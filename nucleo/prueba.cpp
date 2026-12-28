#include "fx.h"
#include <vector>
#include <cstdio>
#include <cmath>
#include <chrono>
using namespace br;
int main() {
  const float sr = 48000; const int S = sr * 6; static Canal *mem = (Canal *)calloc(1, sizeof(Canal)); int fallas = 0;
  std::vector<float> x(S), n(S); srand(3); // música de prueba: bombo, bajo, acorde y platillos a 120
  for (int i = 0; i < S; i++) { double t = i / sr, b = fmod(t * 2, 1), h = fmod(t * 4, 1); x[i] = .5 * sin(2 * M_PI * (50 * b * .5 + 6 * (1 - exp(-b * 18)))) * exp(-b * 6) + .1 * sin(2 * M_PI * 110 * t) + .07 * sin(2 * M_PI * 440 * t) + .06 * sin(2 * M_PI * 660 * t) + .12 * (rand() / (double)RAND_MAX * 2 - 1) * exp(-h * 20); }
  auto rms = [&](std::vector<float> &v, int a, int b) { double s = 0; for (int i = a; i < b; i++) s += v[i] * v[i]; return sqrt(s / (b - a)); };
  auto correr = [&](auto pon, std::vector<float> &L, std::vector<float> &R) { Motor m; m.iniciar(mem, 1, sr); L = x; R = x; for (int i = 0; i < S; i += 128) { pon(m, i / sr); int k = std::min(128, S - i); m.par(0, &L[i], &R[i], k, i / (double)sr * 2); } };
  auto pico = [&](std::vector<float> &v) { float p = 0; for (float f : v) { if (!std::isfinite(f)) return 99.f; p = std::max(p, fabsf(f)); } return p; };
  auto salto = [&](std::vector<float> &v) { float p = 0; for (int i = 1; i < S; i++) p = std::max(p, fabsf(v[i] - v[i - 1])); return p; };
  auto ok = [&](bool b, const char *q) { printf("%s %s\n", b ? "ok  " : "MAL ", q); if (!b) fallas++; };
  std::vector<float> L, R; correr([](Motor &, float) {}, L, R); ok(L == x && R == x, "sin efectos la señal sale idéntica");
  const float r0 = rms(x, S / 3, S * 2 / 3); printf("entrada rms %.3f salto %.3f\n", r0, salto(x));
  const char *N[] = {"", "BPF Echo", "Echo", "Noise", "Spiral Up", "Reverb Up", "HPF Echo", "LPF Echo", "Crush Echo", "Spiral Down", "Reverb Down"};
  for (int e = 1; e <= 10; e++) { auto t0 = std::chrono::steady_clock::now(); correr([&](Motor &m, float t) { m.p[ESCENA] = t < 4 ? e : 0; m.p[PROF] = std::min(1.f, t / 2); }, L, R); double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
    float a = rms(L, sr * 2.5, sr * 4), b = rms(L, sr * 5.6, S), p = pico(L); printf("%-12s rms %.3f vuelve %.3f pico %.2f salto %.2f cpu %.1f%%\n", N[e], a, b, p, salto(L), ms / 60); char q[60]; snprintf(q, 60, "%s estable y cambia el sonido", N[e]); double df = 0; for (int i = sr * 3; i < sr * 4; i++) df += fabs(L[i] - x[i]); ok(p <= 1 && df / sr > .01 && fabs(b / rms(x, sr * 5.6, S) - 1) < .25, q); }
  for (int md = 0; md < 4; md++) for (int s = 0; s < 2; s++) { correr([&](Motor &m, float t) { m.p[ISO] = md; m.p[BAJO] = t > 1 && t < 4 ? (s ? 1.f : 0.f) : .5f; }, L, R); double df = 0; for (int i = sr * 2; i < sr * 4; i++) df += fabs(L[i] - x[i]); bool fin = true; for (int i = S - 4000; i < S; i++) fin &= fabsf(L[i] - x[i]) < .02; printf("iso %d %s rms %.3f pico %.2f salto %.2f\n", md, s ? "der" : "izq", rms(L, sr * 2, sr * 4), pico(L), salto(L)); ok(pico(L) <= 1 && df / sr / 2 > .01 && fin, "isolate cambia y vuelve"); }
  correr([&](Motor &m, float) { m.p[ISO] = 0; m.p[BAJO] = m.p[MEDIO] = m.p[ALTO] = 0; }, L, R); ok(rms(L, sr * 2, S) < 1e-3, "isolator en cero mata todo");
  for (int r = 1; r <= 3; r++) { correr([&](Motor &m, float t) { m.p[SUELTA] = t >= 2 && t < 4 ? r : 0; m.p[TSUELTA] = 2; }, L, R); bool antes = true, luego = true; for (int i = 0; i < sr * 2 - 200; i++) antes &= L[i] == x[i]; for (int i = sr * 5; i < S; i++) luego &= fabsf(L[i] - x[i]) < .01; printf("release %d rms1 %.3f rms2 %.3f pico %.2f salto %.2f\n", r, rms(L, sr * 2, sr * 3), rms(L, sr * 3.5, sr * 4), pico(L), salto(L)); ok(antes && luego && rms(L, sr * 3.6, sr * 4) < r0 * .5, "release entra, se apaga y devuelve la canción"); }
  printf("memoria por par %.1f MB, fallas %d\n", sizeof(Canal) / 1e6, fallas); return fallas;
}
