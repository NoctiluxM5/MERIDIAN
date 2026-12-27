/* MERIDIAN portable entry point. Win64 GUI, UTF-16 throughout. No shell. */
#include <stddef.h>
#include <stdint.h>

typedef uint32_t DWORD;
typedef struct {
  DWORD cb;
  wchar_t *reserved, *desktop, *title;
  DWORD x, y, w, h, cols, rows, fill, flags;
  uint16_t show, pad;
  unsigned char *data;
  void *input, *output, *error;
} Startup;
typedef struct { void *process, *thread; DWORD pid, tid; } Info;
_Static_assert(sizeof(Startup)==104 && sizeof(Info)==24 && sizeof(wchar_t)==2, "Win64 only");

extern DWORD GetModuleFileNameW(void *,wchar_t *,DWORD);
extern DWORD GetFileAttributesW(const wchar_t *);
extern int CreateProcessW(const wchar_t *, wchar_t *,void *,void *,int,DWORD,void *,const wchar_t *,Startup *,Info *);
extern int CloseHandle(void *);
extern int MessageBoxW(void *,const wchar_t *,const wchar_t *,unsigned);
extern void ExitProcess(unsigned) __attribute__((noreturn));
#define LIMIT 32768
static wchar_t file[LIMIT], folder[LIMIT], command[LIMIT];
static Startup startup;
static Info child;

static int present(const wchar_t *p) {
    DWORD attr=GetFileAttributesW(p);
    return attr!=0xffffffffu && !(attr&0x10u);
}
static unsigned writeWide(wchar_t *to,unsigned i,const wchar_t *s){
    while(*s) to[i++]=*s++;
    to[i]=0;
    return i;
}
static int launch(void) {
    DWORD n=GetModuleFileNameW(NULL,folder,LIMIT);
    if(!n || n>=LIMIT-128) return 1;
    while(n && folder[n-1]!=L'\\' && folder[n-1]!=L'/') --n;
    if(!n) return 1;
    writeWide(folder,n,L"runtime");
    n=writeWide(file,0,folder);
    writeWide(file,n,L"\\resources\\app\\src\\main.cjs");
    if(!present(file)) return 2;
    writeWide(file,n,L"\\resources\\app\\src\\renderer\\setup.html");
    if(!present(file)) return 2;
    writeWide(file,n,L"\\MERIDIAN.exe");
    if(!present(file)) return 2;
    command[0]=L'"';
    n=writeWide(command,1,file);
    writeWide(command,n,L"\" --meridian-launcher");
    startup.cb=sizeof startup;
    if(!CreateProcessW(file,command,NULL,NULL,0,0,NULL,folder,&startup,&child)) return 3;
    CloseHandle(child.thread);
    CloseHandle(child.process);
    return 0;
}
#ifndef TEST_LAUNCH
void MeridianStart(void) {
    int code=launch();
    if(code) MessageBoxW(NULL,code==3?
      L"Could not launch MERIDIAN. Check the app files and access to the runtime folder.\n\n无法启动子午线，请检查文件是否完整及 runtime 文件夹是否可访问。":
      L"Extract the entire ZIP to a local folder. Keep MERIDIAN.exe next to the runtime folder.\n\n请先将压缩包完整解压到本地目录，保留 MERIDIAN.exe 同级的 runtime 文件夹。",
      L"MERIDIAN",0x10u);
    ExitProcess(code);
}
#endif
