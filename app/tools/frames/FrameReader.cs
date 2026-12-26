// MERIDIAN Full P1. Windows x64. This process never attaches to a game.
// Scope: only present-start times for the eligible foreground PID. No file-backed traces,
// title strings, screenshots or per-process data leave the helper.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.MemoryMappedFiles;
using System.Runtime.InteropServices;
using System.Threading;
using System.Text;

public static class MeridianFrames {
    static string Session="MERIDIAN.Full.Present.01";
    static string traceState="unavailable";
    static int focusSerial;
    static int scPid; // @flight-only
    static bool HasPublisher(){
        try{using(var map=MemoryMappedFile.OpenExisting(MapName,MemoryMappedFileRights.Read)){return true;}}
        catch{return false;}
    }
    const string MapName=@"Local\Meridian.Full.Present.01";
    static readonly Guid DXGI=new Guid("CA11C036-0102-4A2D-A6AD-F03CFED5D3C9");
    static readonly Guid D3D9=new Guid("783ACA0A-790E-4D7F-8451-AA850511C6B9");
    static readonly CultureInfo Inv=CultureInfo.InvariantCulture;
    static readonly object gate=new object();
    static readonly EventCallback Sink=new EventCallback(Receive);
    static volatile int target=0;
    static volatile bool finished=false;
    static ulong logger=0,consumer=0;
    static IntPtr properties=IntPtr.Zero,log=IntPtr.Zero,loggerName=IntPtr.Zero;
    static Thread worker;
    static readonly Stopwatch watch=Stopwatch.StartNew();
    static long lastRefresh=-10000;
    static int owner,ownId=Process.GetCurrentProcess().Id;
    static readonly Dictionary<long,StreamClock> streams=new Dictionary<long,StreamClock>();
    static bool observing;
    [UnmanagedFunctionPointer(CallingConvention.Winapi)] delegate void EventCallback(IntPtr record);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out int pid);
    [DllImport("advapi32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)] static extern uint StartTraceW(out ulong h,string name,IntPtr props);
    [DllImport("advapi32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)] static extern uint ControlTraceW(ulong h,string name,IntPtr props,uint command);
    [DllImport("advapi32.dll",ExactSpelling=true)] static extern uint EnableTraceEx2(ulong h,ref Guid provider,uint cmd,byte level,ulong any,ulong all,uint timeout,IntPtr pars);
    [DllImport("advapi32.dll",ExactSpelling=true)] static extern ulong OpenTraceW(IntPtr logfile);
    [DllImport("advapi32.dll")] static extern uint CloseTrace(ulong handle);
    [DllImport("advapi32.dll")] static extern uint ProcessTrace([In] ulong[] handles,uint count,IntPtr begin,IntPtr end);
    [DllImport("kernel32.dll")] static extern bool SetConsoleCtrlHandler(ControlHandler callback,bool add);
    delegate bool ControlHandler(uint command);
    static readonly ControlHandler Control=new ControlHandler(CloseConsole);
    static bool CloseConsole(uint code){finished=true;StopTrace();return false;}
    static IntPtr Zero(int size){
        IntPtr p=Marshal.AllocHGlobal(size);Marshal.Copy(new byte[size],0,p,size);return p;
    }
    static int Foreground(){
        int pid=0;GetWindowThreadProcessId(GetForegroundWindow(),out pid);
        if(pid<=0||pid==owner||pid==ownId)return 0;
        if(pid==target&&watch.ElapsedMilliseconds-lastRefresh<3000)return pid;
        lastRefresh=watch.ElapsedMilliseconds;
        try {
            using(Process p=Process.GetProcessById(pid)){
                string exe=p.ProcessName.ToLowerInvariant();
                scPid=(exe=="starcitizen")?pid:0; // @flight-only
                switch(exe){
                    case "meridian":case "explorer":case "shellexperiencehost":case "dwm":
                    case "powershell":case "pwsh":case "windowsterminal":case "taskmgr":
                    case "chrome":case "msedge":case "firefox":case "msedgewebview2":
                    case "discord":case "steam":case "steamwebhelper":case "searchhost":
                    case "startmenuexperiencehost":case "applicationframehost":case "widgets":
                    case "code":case "cmd":case "teams":case "ms-teams":case "textinputhost":
                    case "brave":case "opera":case "vivaldi":case "obs64":case "conhost":return 0;
                }
            }
        }catch{return 0;}
        return pid;
    }
    class StreamClock {
        public long prev,seen;
        public readonly Queue<long> times=new Queue<long>();
        public void Push(long stamp){
            if(stamp<=prev)return;
            if(prev>0&&stamp-prev>Stopwatch.Frequency*2)times.Clear();
            prev=stamp;seen=watch.ElapsedMilliseconds;times.Enqueue(stamp);
            while(times.Count>8192||stamp-times.Peek()>Stopwatch.Frequency*10)times.Dequeue();
        }
    }
    // EVENT_RECORD, x64. Read only the event header, swapchain key and DXGI test flag.
    static void Receive(IntPtr e){
        try {
            int pid=Marshal.ReadInt32(e,12);
            if(pid!=target||pid==0)return;
            int type=(ushort)Marshal.ReadInt16(e,40);
            if(type!=42&&type!=1)return;
            int provider=Marshal.ReadInt32(e,24);
            if(type==42&&provider!=unchecked((int)0xca11c036)||type==1&&provider!=0x783aca0a)return;
            int len=(ushort)Marshal.ReadInt16(e,86);
            IntPtr data=Marshal.ReadIntPtr(e,96);
            long key=0;
            if(data!=IntPtr.Zero&&len>=8){
                if(type==42&&len>=12&&(Marshal.ReadInt32(data,8)&1)!=0)return;
                key=Marshal.ReadInt64(data,0);
            }
            long stamp=Marshal.ReadInt64(e,16);
            lock(gate){
                if(pid!=target)return;
                StreamClock stream;
                if(!streams.TryGetValue(key,out stream)){
                    if(streams.Count>32)streams.Clear();
                    streams[key]=stream=new StreamClock();
                }
                stream.Push(stamp);
            }
        }catch{}
    }
    // Windows x64 ENABLE_TRACE_PARAMETERS v2 + a single EVENT_FILTER_TYPE_PID.
    static bool Provider(Guid provider,int pid){
        if(pid==0)return EnableTraceEx2(logger,ref provider,0,0,0,0,0,IntPtr.Zero)==0;
        IntPtr pars=Zero(80);
        try{
            Marshal.WriteInt32(pars,0,2);Marshal.WriteIntPtr(pars,32,IntPtr.Add(pars,48));
            Marshal.WriteInt32(pars,40,1);Marshal.WriteIntPtr(pars,48,IntPtr.Add(pars,64));
            Marshal.WriteInt32(pars,56,4);Marshal.WriteInt32(pars,60,unchecked((int)0x80000004));
            Marshal.WriteInt32(pars,64,pid);
            return EnableTraceEx2(logger,ref provider,1,5,2,0,500,pars)==0;
        }finally{Marshal.FreeHGlobal(pars);}
    }
    static bool Start(bool retry){
        if(HasPublisher()){traceState="helper";return false;}
        if(IntPtr.Size!=8||!Stopwatch.IsHighResolution)return false;
        // EVENT_TRACE_PROPERTIES v1. This is a private-purpose real-time user-mode session.
        properties=Zero(2048);Marshal.WriteInt32(properties,0,2048);
        Marshal.WriteInt32(properties,40,1);Marshal.WriteInt32(properties,44,0x20000);
        Marshal.WriteInt32(properties,48,16);Marshal.WriteInt32(properties,52,4);
        Marshal.WriteInt32(properties,56,32);Marshal.WriteInt32(properties,64,0x10000100);
        Marshal.WriteInt32(properties,68,1);Marshal.WriteInt32(properties,116,120);
        ulong h;
        uint err=StartTraceW(out h,Session,properties);
        if(err==183&&retry){
            // Never stop a logger by name. A collision may be a live peer.
            // Prefer an existing helper, otherwise try one private name.
            Marshal.FreeHGlobal(properties);properties=IntPtr.Zero;
            Session+="."+Guid.NewGuid().ToString("N");
            return Start(false);
        }
        if(err!=0){traceState=err==5?"denied":err==183?"busy":"unavailable";return false;}
        logger=h;
        // EVENT_TRACE_LOGFILEW: live, raw QPC, EVENT_RECORD callback.
        log=Zero(1024);loggerName=Marshal.StringToHGlobalUni(Session);Marshal.WriteIntPtr(log,8,loggerName);
        Marshal.WriteInt32(log,28,0x10001100);
        Marshal.WriteIntPtr(log,424,Marshal.GetFunctionPointerForDelegate(Sink));
        consumer=OpenTraceW(log);
        if(consumer==UInt64.MaxValue||consumer==0){consumer=0;StopTrace();return false;}
        worker=new Thread(delegate(){
            try{ProcessTrace(new ulong[]{consumer},1,IntPtr.Zero,IntPtr.Zero);}catch{}
        });
        worker.IsBackground=true;worker.Start();traceState=retry?"ready":"separate";return true;
    }
    static void Focus(int id){
        if(id==target)return;
        lock(gate){target=id;focusSerial++;streams.Clear();}
        if(logger!=0){
            Provider(DXGI,id);Provider(D3D9,id);observing=id!=0;
        }
    }
    static void StopTrace(){
        lock(typeof(MeridianFrames)){
            if(logger!=0){
                ulong handle=logger;logger=0;
                try{Marshal.WriteInt32(properties,112,0);ControlTraceW(handle,null,properties,1);}catch{}
            }
            if(consumer!=0){try{CloseTrace(consumer);}catch{}consumer=0;}
        }
    }
    static double[] Rates(){
        long now=watch.ElapsedMilliseconds;long[] a=null;
        int top=0;
        lock(gate){
            foreach(StreamClock s in streams.Values){
                if(s.times.Count<5||now-s.seen>1750)continue;
                int recent=0;foreach(long ts in s.times)if(s.prev-ts<=Stopwatch.Frequency)recent++;
                if(recent>top){top=recent;a=s.times.ToArray();}
            }
        }
        if(a==null||top<5)return null;
        int n=a.Length,start=n-top;
        double slice=1000.0/Stopwatch.Frequency,ms=(a[n-1]-a[start])*slice/(top-1);
        if(ms<.1||ms>500)return null;
        double low=0;
        if(n>=101){
            long[] gaps=new long[n-1];for(int i=1;i<n;i++)gaps[i-1]=a[i]-a[i-1];
            Array.Sort(gaps);int count=(n-2)/100+1;double sum=0;
            for(int j=0;j<count;j++)sum+=gaps[gaps.Length-1-j];
            if(sum>0)low=count*1000.0/(sum*slice);
        }
        return new double[]{1000.0/ms,ms,low};
    }
    static uint lastRtss=0; static long lastUpdate=-10000;
    static double[] Rtss(int id){
        if(id==0)return null;
        try{
            using(MemoryMappedFile m=MemoryMappedFile.OpenExisting("RTSSSharedMemoryV2",MemoryMappedFileRights.Read))
            using(MemoryMappedViewAccessor a=m.CreateViewAccessor(0,0,MemoryMappedFileAccess.Read)){
                if(a.Capacity<32||a.ReadUInt32(0)!=0x52545353||a.ReadUInt32(4)<0x20000)return null;
                long size=a.ReadUInt32(8),offset=a.ReadUInt32(12),count=a.ReadUInt32(16);
                if(size<284||offset<20||count>4096||offset+count*size>a.Capacity)return null;
                for(int i=0;i<count;i++){
                    long p=offset+i*size;if(a.ReadInt32(p)!=id)continue;
                    uint start=a.ReadUInt32(p+268),end=a.ReadUInt32(p+272),frames=a.ReadUInt32(p+276);
                    if(lastRtss!=end){lastRtss=end;lastUpdate=watch.ElapsedMilliseconds;}
                    if(watch.ElapsedMilliseconds-lastUpdate>1800||end==start||frames==0)return null;
                    double ms=(double)unchecked(end-start)/frames;
                    if(ms>=.1&&ms<500)return new double[]{1000.0/ms,ms,0};
                }
            }
        }catch{}
        return null;
    }


    // Optional native fallback on systems without NVIDIA's reader. Aggregate all
    // 3D engine instances on the same physical engine, then choose its busiest group.
    [DllImport("pdh.dll",CharSet=CharSet.Unicode,ExactSpelling=true)] static extern uint PdhOpenQueryW(string src,IntPtr data,out IntPtr q);
    [DllImport("pdh.dll",CharSet=CharSet.Unicode,ExactSpelling=true)] static extern uint PdhAddEnglishCounterW(IntPtr q,string name,IntPtr data,out IntPtr counter);
    [DllImport("pdh.dll")] static extern uint PdhCollectQueryData(IntPtr q);
    [DllImport("pdh.dll")] static extern uint PdhGetFormattedCounterValue(IntPtr counter,uint flags,IntPtr type,IntPtr val);
    [DllImport("pdh.dll",CharSet=CharSet.Unicode,ExactSpelling=true)] static extern uint PdhGetFormattedCounterArrayW(IntPtr c,uint f,ref uint size,ref uint count,IntPtr buf);
    [DllImport("pdh.dll")] static extern uint PdhCloseQuery(IntPtr q);
    static IntPtr query,cpu,gpu;
    static double clockMHz,load=-1;
    static void OpenCounters(){
        if(PdhOpenQueryW(null,IntPtr.Zero,out query)!=0)return;
        PdhAddEnglishCounterW(query,@"\Processor Information(_Total)\Processor Frequency",IntPtr.Zero,out cpu);
        if(Environment.GetEnvironmentVariable("MERIDIAN_GPU_FALLBACK")=="1")
            PdhAddEnglishCounterW(query,@"\GPU Engine(*)\Utilization Percentage",IntPtr.Zero,out gpu);
        PdhCollectQueryData(query);
    }
    static double Number(IntPtr p){return BitConverter.Int64BitsToDouble(Marshal.ReadInt64(p,8));}
    static void Counters(){
        if(query==IntPtr.Zero||PdhCollectQueryData(query)!=0)return;
        IntPtr item=Zero(16);
        try{
            if(cpu!=IntPtr.Zero&&PdhGetFormattedCounterValue(cpu,512,IntPtr.Zero,item)==0&&Marshal.ReadInt32(item)<=1)
                clockMHz=Number(item);
        }finally{Marshal.FreeHGlobal(item);}
        if(gpu==IntPtr.Zero)return;
        load=-1;
        uint len=0,count=0;
        PdhGetFormattedCounterArrayW(gpu,512,ref len,ref count,IntPtr.Zero);
        if(len==0||len>16777216)return;
        IntPtr buf=Marshal.AllocHGlobal((int)len);
        try{
            if(PdhGetFormattedCounterArrayW(gpu,512,ref len,ref count,buf)!=0||count>len/24)return;
            var usage=new Dictionary<string,double>();
            for(int i=0;i<count;i++){
                IntPtr ptr=IntPtr.Add(buf,i*24);
                if(Marshal.ReadInt32(ptr,8)>1)continue;
                string name=Marshal.PtrToStringUni(Marshal.ReadIntPtr(ptr));
                if(String.IsNullOrEmpty(name)||name.IndexOf("engtype_3D",StringComparison.OrdinalIgnoreCase)<0)continue;
                int index=name.IndexOf("luid_",StringComparison.OrdinalIgnoreCase);if(index<0)continue;
                string group=name.Substring(index);
                double old;usage.TryGetValue(group,out old);
                double value=Number(IntPtr.Add(ptr,8));
                if(value>=0&&value<=100){usage[group]=old+value; load=Math.Max(load,Math.Min(100,old+value));}
            }
        }finally{Marshal.FreeHGlobal(buf);}
    }
    static double[] External(int id){
        if(id<=0)return null;
        try{
            using(var m=MemoryMappedFile.OpenExisting(MapName,MemoryMappedFileRights.Read))
            using(var a=m.CreateViewAccessor(0,64,MemoryMappedFileAccess.Read)){
                long at=a.ReadInt64(0);
                if(at==0||Math.Abs(DateTime.UtcNow.Ticks-at)>22000000||a.ReadInt32(8)!=id)return null;
                double[] b={a.ReadDouble(16),a.ReadDouble(24),a.ReadDouble(32)};
                if(at==a.ReadInt64(0)&&b[0]>0&&b[1]>0)return b;
            }
        }catch{}
        return null;
    }
    static string F(double v){
        return Double.IsNaN(v)||Double.IsInfinity(v)||v<0?"null":v.ToString("0.###",Inv);
    }
    static string Value(double[] row,int col){
        return row==null||row[col]<=0?"null":F(row[col]);
    }
    public static int Run(int parent,bool publisher){
        if(IntPtr.Size!=8)return 7;
        owner=parent;
        MemoryMappedFile map=null;MemoryMappedViewAccessor view=null;
        Process host=null;
        try{
            if(!publisher)host=Process.GetProcessById(parent);
            SetConsoleCtrlHandler(Control,true);
            AppDomain.CurrentDomain.ProcessExit+=delegate {StopTrace();};
            bool ok=Start(true);
            if(publisher){
                if(!ok){Console.WriteLine("Trace unavailable ("+traceState+"). Keep any active helper open.");return 2;}
                map=MemoryMappedFile.CreateNew(MapName,64,MemoryMappedFileAccess.ReadWrite);
                view=map.CreateViewAccessor(0,64);
                Console.WriteLine("MERIDIAN    /    FPS   +   DXGI   /   D3D9");
                Console.WriteLine("Keep this helper open. Press Q to end capture.");
            }else{
                try{OpenCounters();}catch{}
                Thread pipe=new Thread(delegate(){
                    try{while(Console.ReadLine()!=null){} }catch{} finally{finished=true;}
                });
                pipe.IsBackground=true;pipe.Start();
            }
            int step=0;
            while(!finished){
                if(publisher){
                    if(Console.KeyAvailable&&Console.ReadKey(true).Key==ConsoleKey.Q)break;
                }else if(host.HasExited)break;
                int pid=Foreground();
                Focus(pid);
                if(logger!=0&&observing&&step%2==0)ControlTraceW(logger,null,properties,3);
                double[] b=ok?Rates():null;
                string source=b!=null?"DXGI / D3D9":"";
                if(publisher){
                    view.Write(0,0L);view.Write(8,pid);
                    if(b!=null){
                        view.Write(16,b[0]);view.Write(24,b[1]);view.Write(32,b[2]);
                        view.Write(0,DateTime.UtcNow.Ticks);
                    }
                }else{
                    if(b==null){b=External(pid);if(b!=null)source="DXGI / D3D9";}
                    if(b==null){b=Rtss(pid);if(b!=null)source="RTSS";}
                    if(step%4==0){try{Counters();}catch{load=-1;}}
                    Console.WriteLine("{\"gameFps\":"+Value(b,0)+",\"frameMs\":"+Value(b,1)+",\"lowFps\":"+Value(b,2)+
                        ",\"source\":\""+source+"\",\"available\":"+(ok?"true":"false")+
                        ",\"clock\":"+F(clockMHz)+",\"gpu\":"+F(load)+
                        ",\"sc\":"+(pid>0&&pid==scPid?"true":"false")+ // @flight-only
                        ",\"focus\":"+focusSerial.ToString(Inv)+
                        ",\"state\":\""+traceState+"\"}");
                }
                step++;Thread.Sleep(240);
            }
            return 0;
        }finally{
            StopTrace();if(worker!=null)worker.Join(900);
            if(view!=null)view.Dispose();if(map!=null)map.Dispose();
            if(host!=null)host.Dispose();if(query!=IntPtr.Zero)PdhCloseQuery(query);
            // All remaining native allocations belong to this single-use process.
        }
    }
}
