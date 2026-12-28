#include "fx.h"
extern "C" void *memset(void *d, int c, unsigned long n) { char *p = (char *)d; while (n--) *p++ = (char)c; return d; }
extern "C" void *memcpy(void *d, const void *s, unsigned long n) { char *p = (char *)d; const char *q = (const char *)s; while (n--) *p++ = *q++; return d; }
alignas(16) static char lugarC[sizeof(br::Canal)], lugarM[sizeof(br::Motor)];   // en cero: no engorda el archivo
static br::Canal &canal = *reinterpret_cast<br::Canal *>(lugarC); static br::Motor &m = *reinterpret_cast<br::Motor *>(lugarM); static float L[128], R[128];
#define EXP(n) extern "C" __attribute__((export_name(#n)))
EXP(iniciar) void iniciar(float sr) { m.iniciar(&canal, 1, sr); }
EXP(poner) void poner(int i, float v) { if (i >= 0 && i < br::NP) m.p[i] = v; }
EXP(bpm) void bpm(float v) { if (v > 30 && v < 300) m.bpm = v; }
EXP(izq) float *izq() { return L; }
EXP(der) float *der() { return R; }
EXP(bloque) void bloque(int n, double b) { m.par(0, L, R, n, b); }
