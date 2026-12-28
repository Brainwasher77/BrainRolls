// Núcleo de efectos de BrainRolls, by @BRAINWASHERDJ. El mismo código corre en la app nativa (canción)
// y en WebAssembly (pads). Sin librerías para poder compilar en los dos lados.
#pragma once
namespace br {
typedef unsigned int u32;
static const float PI = 3.14159265f;
static inline float lim(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float ab(float x) { return x < 0 ? -x : x; }
static inline float piso(float x) { float t = (float)(int)x; return t > x ? t - 1 : t; }
static inline float raiz(float x) { return __builtin_sqrtf(x); }
static inline float exp2_(float x) { x = lim(x, -60, 60); float f = piso(x), r = x - f; union { u32 i; float f; } u; u.i = (u32)((int)f + 127) << 23; return u.f * (1 + r * (.6931472f + r * (.2402265f + r * (.0554953f + r * (.0096838f + r * .0013254f))))); }
static inline float seno(float x) { x = x / (2 * PI); x -= piso(x + .5f); float y = 8 * x - 16 * x * ab(x); return .225f * (y * ab(y) - y) + y; }
static inline float tang(float x) { return seno(x) / seno(x + PI / 2); }
static inline float tanh_(float x) { x = lim(x, -3, 3); return x * (27 + x * x) / (27 + 9 * x * x); }

struct Svf {                       // filtro de estado variable (LP, BP, HP)
  float g = 0, k = 1, a1 = 1, a2 = 0, a3 = 0, s1[2] = {0, 0}, s2[2] = {0, 0}, lp = 0, bp = 0, hp = 0;
  void afinar(float f, float q, float sr) { g = tang(PI * lim(f, 10, sr * .45f) / sr); k = 1 / q; a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
  void ir(float x, int c) { float v3 = x - s2[c], v1 = a1 * s1[c] + a2 * v3, v2 = s2[c] + a2 * s1[c] + a3 * v3; s1[c] = 2 * v1 - s1[c]; s2[c] = 2 * v2 - s2[c]; lp = v2; bp = v1; hp = x - k * v1 - v2; }
};
struct Ring { float *d; u32 n, w; float leer(float atras) const { float p = (float)w - atras; while (p < 0) p += n; u32 i = (u32)p; float f = p - i; i %= n; u32 j = i + 1 == n ? 0 : i + 1; return d[i] + (d[j] - d[i]) * f; } float en(u32 a) const { return d[(w + n - a % n) % n]; } };

enum { NHIST = 1 << 19, NECO = 1 << 18, NBANDA = 1 << 18, NREV = 8 };
enum P { ESCENA, PROF, SUB1, SUB2, ISO, BAJO, MEDIO, ALTO, SUELTA, TSUELTA, NIVEL, NP };

struct Canal {
  float h[2][NHIST], eco[2][NECO], add[2][NECO], ban[3][2][NBANDA], rev[NREV][8192];
  u32 wh, we, wb, rw[NREV]; float rlp[NREV];
  Svf x1l[2], x1h[2], x2l[2], x2h[2], apf, fs, fs2, fe; float env[3], gg[3], ga[3];
  float d, dEco, dEco2, xf, act, isoA, iso[3], relX, relT, relPos, cr[2], crT; u32 azar; int esc, isoM, rel, relIni, zona[3]; u32 rollS[3]; int rollL[3]; float rollX[3], grano;
};

struct Motor {
  Canal *c; int n; float sr, p[NP]; double beat; float bpm; int lrev[NREV]; float kf;
  void iniciar(Canal *mem, int canales, float hz) {
    c = mem; n = canales; sr = hz; bpm = 120; beat = 0; for (int i = 0; i < NP; i++) p[i] = 0;
    p[PROF] = 0; p[SUB1] = p[SUB2] = .5f; p[BAJO] = p[MEDIO] = p[ALTO] = .5f; p[TSUELTA] = 1; p[NIVEL] = 1;
    static const int b[NREV] = {1423, 1637, 1867, 2099, 2371, 2689, 3001, 3307}; for (int i = 0; i < NREV; i++) { lrev[i] = (int)(b[i] * sr / 44100); if (lrev[i] > 8190) lrev[i] = 8190; }
    for (int k = 0; k < n; k++) { Canal &q = c[k]; char *z = (char *)&q; for (unsigned long i = 0; i < sizeof(Canal); i++) z[i] = 0;
      for (int i = 0; i < 2; i++) { q.x1l[i].afinar(250, .7071f, sr); q.x1h[i].afinar(250, .7071f, sr); q.x2l[i].afinar(2500, .7071f, sr); q.x2h[i].afinar(2500, .7071f, sr); }
      q.apf.afinar(2500, .7071f, sr); q.fs.afinar(1000, .8f, sr); q.fs2.afinar(1000, .8f, sr); q.fe.afinar(200, .7f, sr); q.azar = 22222 + k; q.dEco = q.dEco2 = sr * .25f; q.xf = 1; for (int i = 0; i < 3; i++) { q.iso[i] = .5f; q.gg[i] = 1; q.rollL[i] = 0; } }
    kf = 1 - exp2_(-1 / (.02f * sr));
  }
  static float beatsDe(float x) { return x < .2f ? .25f : x < .4f ? .5f : x < .6f ? .75f : x < .8f ? 1.f : 2.f; }
  // Un bloque de un par estéreo. b0 = beat al empezar el bloque.
  void par(int k, float *L, float *R, int nf, double b0) {
    Canal &q = c[k]; const float spb = sr * 60 / bpm; float *io[2] = {L, R};
    int esc = (int)p[ESCENA]; if (esc) q.esc = esc; const float dObj = esc ? p[PROF] : 0; const int isoM = (int)p[ISO];
    const bool neutro = ab(p[BAJO] - .5f) < .01f && ab(p[MEDIO] - .5f) < .01f && ab(p[ALTO] - .5f) < .01f; if (isoM != q.isoM && !neutro) q.isoM = isoM; else if (neutro) q.isoM = isoM;
    const int relN = (int)p[SUELTA]; if (relN && !q.rel) { q.rel = relN; q.relT = 0; q.relPos = 0; } else if (relN && q.rel != relN && q.relT > 0) { q.rel = relN; q.relT = 0; q.relPos = 0; }
    const int e = q.esc; const bool echo = e == 1 || e == 2 || (e >= 6 && e <= 8), spi = e == 4 || e == 9;
    float dq = lim(beatsDe(p[SUB1]) * spb, 64, NECO - 9000);
    if (q.xf >= 1 && ab(dq - q.dEco2) > .5f) { q.dEco = q.dEco2; q.dEco2 = dq; q.xf = 0; }
    const float d0 = q.d, res = .7f + p[SUB2] * 1.6f; float f1 = 1000, dd = d0;
    switch (e) { case 1: f1 = 300 * exp2_(dd * 3); q.fs.afinar(f1, 1 + p[SUB2] * 2, sr); break; case 3: f1 = 250 * exp2_(dd * 5 + p[SUB1] * 1.2f - .6f); q.fs.afinar(f1, res, sr); break; case 5: f1 = 60 * exp2_(dd * 5); q.fs.afinar(f1, .7f, sr); break;
      case 6: f1 = 20 * exp2_(dd * 7.6f); q.fs.afinar(f1, res, sr); q.fs2.afinar(f1, .7f, sr); break; case 7: f1 = 20000 * exp2_(-dd * 7.2f); q.fs.afinar(f1, res, sr); q.fs2.afinar(f1, .7f, sr); break; case 10: f1 = 20000 * exp2_(-dd * 6); q.fs.afinar(f1, .7f, sr); break; default: break; }
    const float fb = lim((echo ? .25f + p[SUB2] * .62f : .55f + p[SUB2] * .38f), 0, .93f), rt = .72f + (e == 5 || e == 10 ? p[SUB1] : .5f) * .24f, semi = (e == 4 ? 1.f : -1.f) * (1 + p[SUB2] * 6) / 12, pr = exp2_(semi);
    const float at = 1 - exp2_(-1 / (.001f * sr)), re = 1 - exp2_(-1 / (.09f * sr));
    for (int i = 0; i < nf; i++) {
      q.d += (dObj - q.d) * kf * .5f; const float d = q.d < .0005f && !dObj ? (q.d = 0) : q.d;
      float s[2] = {L[i], R[i]}; const double bt = b0 + i / (double)spb;
      // ---- Isolate: tres bandas ----
      q.isoA += ((neutro ? 0.f : 1.f) - q.isoA) * kf; if (neutro && q.isoA < .0005f) q.isoA = 0;
      float isoP[3]; for (int j = 0; j < 3; j++) { q.iso[j] += (p[BAJO + j] - q.iso[j]) * kf; isoP[j] = q.iso[j]; }
      {
        float b[3][2], o[2] = {0, 0};
        for (int ch = 0; ch < 2; ch++) {
          q.x1l[0].ir(s[ch], ch); q.x1l[1].ir(q.x1l[0].lp, ch); q.x1h[0].ir(s[ch], ch); q.x1h[1].ir(q.x1h[0].hp, ch); const float lo = q.x1l[1].lp, r = q.x1h[1].hp;
          q.apf.ir(lo, ch); b[0][ch] = lo - 2 * q.apf.k * q.apf.bp; q.x2l[0].ir(r, ch); q.x2l[1].ir(q.x2l[0].lp, ch); q.x2h[0].ir(r, ch); q.x2h[1].ir(q.x2h[0].hp, ch); b[1][ch] = q.x2l[1].lp; b[2][ch] = q.x2h[1].hp;
        }
        for (int j = 0; j < 3; j++) for (int ch = 0; ch < 2; ch++) q.ban[j][ch][q.wb] = b[j][ch];
        float ad[2] = {0, 0};
        if (q.isoA > 0) for (int j = 0; j < 3; j++) {
          const float x = isoP[j], iz = lim((.5f - x) * 2, 0, 1), de = lim((x - .5f) * 2, 0, 1); float g = 1;
          if (q.isoM == 0) { g = x < .5f ? (1 - iz) * (1 - iz) : 1 + de; }
          else if (q.isoM == 1) { g = (1 - iz) * (1 - iz); ad[0] += b[j][0] * de * .8f; ad[1] += b[j][1] * de * .8f; }
          else if (q.isoM == 2) {
            if (iz > .02f) { const float v = iz < .35f ? .5f : iz < .7f ? .25f : .125f; float f = (float)(bt / v); f -= piso(f); const float obj = f < .5f ? 1.f : 1 - lim(iz * 4, 0, 1); q.ga[j] += (obj - q.ga[j]) * kf * 6; g = q.ga[j]; } else q.ga[j] = 1;
            const int z = de < .06f ? 0 : de < .3f ? 1 : de < .55f ? 2 : de < .8f ? 3 : 4;
            if (z != q.zona[j]) { q.zona[j] = z; if (z) { const float v = 2.f / (1 << z); double f = bt / v; f -= (double)(long long)f; if (f < 0) f += 1; const int len = (int)lim(v * spb, 64, NBANDA / 2 - 1); q.rollL[j] = len; q.rollS[j] = (q.wb + NBANDA - (u32)(f * len)) % NBANDA; } }
            q.rollX[j] += ((z ? 1.f : 0.f) - q.rollX[j]) * kf * 4;
            if (q.rollX[j] > .001f && q.rollL[j]) { const int len = q.rollL[j]; u32 t = (q.wb + NBANDA - q.rollS[j]) % NBANDA; t %= len; const float w = lim((float)(t < (u32)len - t ? t : len - t) / (.002f * sr), 0, 1); for (int ch = 0; ch < 2; ch++) { const float v = q.ban[j][ch][(q.rollS[j] + t) % NBANDA] * w; b[j][ch] += (v - b[j][ch]) * q.rollX[j]; } }
          } else {
            const float m = ab(b[j][0]) > ab(b[j][1]) ? ab(b[j][0]) : ab(b[j][1]); q.env[j] += (m - q.env[j]) * (m > q.env[j] ? at : re);
            if (iz > .02f) { const float th = .02f + iz * iz * .45f; q.ga[j] += ((q.env[j] > th ? 1.f : 0.f) - q.ga[j]) * (q.env[j] > th ? at * .5f : re * 3); g = q.ga[j]; } else q.ga[j] = 1;
            if (de > .02f) for (int ch = 0; ch < 2; ch++) { const float v = tanh_(b[j][ch] * (1 + de * 14)) * (.9f - de * .45f); b[j][ch] += (v - b[j][ch]) * lim(de * 4, 0, 1); }
          }
          o[0] += b[j][0] * g; o[1] += b[j][1] * g;
        }
        { Ring r0{q.add[0], NECO, q.we}, r1{q.add[1], NECO, q.we}; const float D = lim(.5f * spb, 64, NECO - 2), y0 = r0.leer(D), y1 = r1.leer(D); q.add[0][q.we] = ad[0] + y1 * .55f; q.add[1][q.we] = ad[1] + y0 * .55f; if (q.isoM == 1) { o[0] += y0; o[1] += y1; } }
        if (q.isoA > 0) for (int ch = 0; ch < 2; ch++) s[ch] += (o[ch] - s[ch]) * q.isoA;
        q.wb = (q.wb + 1) % NBANDA;
      }
      // ---- Scene ----
      if (q.xf < 1) q.xf += 1 / (.03f * sr);
      Ring a{q.eco[0], NECO, q.we}, z{q.eco[1], NECO, q.we}; float in[2] = {0, 0}, y[2], out[2] = {s[0], s[1]};
      const float m = lim(q.xf, 0, 1); y[0] = a.leer(q.dEco) * (1 - m) + a.leer(q.dEco2) * m; y[1] = z.leer(q.dEco) * (1 - m) + z.leer(q.dEco2) * m;
      if (spi) { // espiral: cada repetición cambia de tono
        const float G = .05f * sr; q.grano += (1 - pr) / G; q.grano -= piso(q.grano); float g1 = q.grano, g2 = g1 + .5f; if (g2 >= 1) g2 -= 1; const float w1 = 1 - ab(2 * g1 - 1), w2 = 1 - w1; const float D = lim(dq, 64, NECO - 9000);
        y[0] = a.leer(D + g1 * G) * w1 + a.leer(D + g2 * G) * w2; y[1] = z.leer(D + g1 * G) * w1 + z.leer(D + g2 * G) * w2; }
      float rin = 0, dry = 1, wet = 1;
      for (int ch = 0; ch < 2; ch++) {
        float x = s[ch];
        switch (d > 0 ? e : 0) {
          case 1: q.fs.ir(x, ch); in[ch] = q.fs.bp * q.fs.k * d * 1.3f; break;
          case 2: in[ch] = x * d * .8f; break;
          case 3: { q.azar = q.azar * 1664525u + 1013904223u; q.fs.ir((float)(int)q.azar / 2147483648.f, ch); float t = (float)(bt / beatsDe(p[SUB2])); t -= piso(t); out[ch] = x + q.fs.bp * q.fs.k * d * d * .55f * (.45f + .55f * t); break; }
          case 4: in[ch] = x * d * .75f; break;
          case 5: q.fs.ir(x, ch); rin += q.fs.hp * d; break;
          case 6: q.fs.ir(x, ch); q.fs2.ir(q.fs.hp, ch); out[ch] = x + (q.fs2.hp - x) * lim(d * 8, 0, 1); in[ch] = out[ch] * d * .7f; break;
          case 7: q.fs.ir(x, ch); q.fs2.ir(q.fs.lp, ch); out[ch] = x + (q.fs2.lp - x) * lim(d * 8, 0, 1); in[ch] = out[ch] * d * .7f; break;
          case 8: { if (ch == 0) { q.crT += exp2_(-d * 4.6f); } if (q.crT >= 1) { const float Q = exp2_(9 - d * 6); q.cr[ch] = piso(x * Q + .5f) / Q; if (ch == 1) q.crT -= piso(q.crT); } out[ch] = x + (q.cr[ch] - x) * lim(d * 5, 0, 1); in[ch] = out[ch] * d * .6f; break; }
          case 9: in[ch] = x * d * .8f; out[ch] = x * (1 - d * d); break;
          case 10: q.fs.ir(x, ch); rin += q.fs.lp * d; out[ch] = (x + (q.fs.lp - x) * lim(d * 6, 0, 1)) * (1 - d * d); break;
          default: break;
        }
      }
      (void)dry; (void)wet;
      for (int ch = 0; ch < 2; ch++) { float v = in[ch] + y[ch] * fb; q.fe.ir(v, ch); v = echo || spi ? q.fe.hp * .35f + v * .65f : v * .98f; q.eco[ch][q.we] = tanh_(v * .7f) / .7f; out[ch] += y[ch] * (e == 1 ? 1.1f : .85f); }
      q.we = (q.we + 1) % NECO;
      { // reverberación: 8 líneas cruzadas
        float v[NREV], sum = 0; for (int j = 0; j < NREV; j++) { u32 r = (q.rw[j] + 8192 - lrev[j]) & 8191; v[j] = q.rev[j][r]; q.rlp[j] += (v[j] - q.rlp[j]) * .55f; v[j] = q.rlp[j]; sum += v[j]; } sum *= .25f;
        for (int j = 0; j < NREV; j++) { q.rev[j][q.rw[j]] = rin * (e == 5 ? .4f : .13f) + (v[j] - sum) * rt; q.rw[j] = (q.rw[j] + 1) & 8191; }
        out[0] += (v[0] - v[2] + v[4] - v[6]) * 1.1f; out[1] += (v[1] - v[3] + v[5] - v[7]) * 1.1f; }
      // ---- Release ----
      q.wh = (q.wh + 1) % NHIST; q.h[0][q.wh] = out[0]; q.h[1][q.wh] = out[1];
      q.relX += ((relN ? 1.f : 0.f) - q.relX) * kf * 2;
      if (q.rel) {
        const float T = lim(p[TSUELTA], .25f, 8) * spb; float r[2] = {0, 0}; const float t = q.relT;
        if (q.rel == 1) { const float v = lim(1 - t / T, 0, 1); q.relPos += v; const float at_ = t - q.relPos; if (at_ < NHIST - 4) for (int ch = 0; ch < 2; ch++) { Ring u{q.h[ch], NHIST, q.wh}; r[ch] = u.leer(at_) * lim(v * 8, 0, 1); } }
        else if (q.rel == 3) { const float v = lim(1 - t / T, 0, 1), w = 3.2f * v * raiz(v); q.relPos += w; const float at_ = t + q.relPos; if (at_ < NHIST - 4) for (int ch = 0; ch < 2; ch++) { Ring u{q.h[ch], NHIST, q.wh}; r[ch] = u.leer(at_) * lim(v * 6, 0, 1) * lim(t / 200, 0, 1); } }
        else { const float D = .5f * spb; const int kk = (int)(t / D); const float o = t - kk * D, w = lim((o < D - o ? o : D - o) / (.002f * sr), 0, 1), g = exp2_(-(kk + 1) * (2.2f / lim(p[TSUELTA], .5f, 8) + .15f)); const float at_ = t + D - o; if (at_ < NHIST - 4) for (int ch = 0; ch < 2; ch++) { Ring u{q.h[ch], NHIST, q.wh}; r[ch] = u.leer(at_) * g * w; } }
        for (int ch = 0; ch < 2; ch++) out[ch] += (r[ch] - out[ch]) * lim(q.relX, 0, 1);
        q.relT += 1; if (!relN && q.relX < .001f) { q.rel = 0; q.relX = 0; }
      }
      // Sin efectos la señal sale intacta; con efectos, un techo suave.
      const bool viva = d > 0 || q.isoA > 0 || q.rel; q.act = viva ? 1 : q.act * .99995f; if (q.act < .001f) q.act = 0;
      for (int ch = 0; ch < 2; ch++) { float v = out[ch]; if (q.act > 0) { const float m2 = ab(v); if (m2 > .8f) v = (v < 0 ? -1 : 1) * (.8f + .19f * tanh_((m2 - .8f) / .19f)); } io[ch][i] = v; }
    }
  }
  void bloque(float **L, float **R, int nf, double b0) { for (int k = 0; k < n; k++) par(k, L[k], R[k], nf, b0); }
};
}
