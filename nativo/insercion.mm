// Pasa el audio de rekordbox por los efectos de BrainRolls y lo devuelve por el mismo equipo y los mismos canales.
// Usa Core Audio Process Taps (macOS 14.2+). Si este proceso se cierra, macOS devuelve el sonido directo de rekordbox.
// Entrada (una orden por línea): "p <n> <valor>", "t <bpm> <beat> <epoch ms>", "fin". Salida: una línea JSON por estado.
#import <Foundation/Foundation.h>
#import <AppKit/AppKit.h>
#import <CoreAudio/CoreAudio.h>
#import <CoreAudio/AudioHardwareTapping.h>
#import <CoreAudio/CATapDescription.h>
#include <mach/mach_time.h>
#include <atomic>
#include <vector>
#include <cmath>
#include "../nucleo/fx.h"
using namespace br;

static std::atomic<float> gP[NP]; static std::atomic<double> gBpm{120}, gB0{0}, gT0{0};
static std::atomic<float> gPico{0}; static std::atomic<uint64_t> gVueltas{0}; static std::atomic<int> gError{0};
static double hostMs(uint64_t h) { static mach_timebase_info_data_t t; if (!t.denom) mach_timebase_info(&t); return (double)h * t.numer / t.denom / 1e6; }
static void decir(NSDictionary *d) { NSData *j = [NSJSONSerialization dataWithJSONObject:d options:0 error:nil]; fwrite(j.bytes, 1, j.length, stdout); fputc('\n', stdout); fflush(stdout); }
static AudioObjectPropertyAddress dir(AudioObjectPropertySelector s, AudioObjectPropertyScope sc = kAudioObjectPropertyScopeGlobal) { return {s, sc, kAudioObjectPropertyElementMain}; }
template <class T> static bool leer(AudioObjectID o, AudioObjectPropertyAddress a, T &v) { UInt32 n = sizeof(T); return AudioObjectGetPropertyData(o, &a, 0, nullptr, &n, &v) == noErr; }
static std::vector<AudioObjectID> lista(AudioObjectID o, AudioObjectPropertyAddress a) { UInt32 n = 0; std::vector<AudioObjectID> v; if (AudioObjectGetPropertyDataSize(o, &a, 0, nullptr, &n) || !n) return v; v.resize(n / sizeof(AudioObjectID)); if (AudioObjectGetPropertyData(o, &a, 0, nullptr, &n, v.data())) v.clear(); v.resize(n / sizeof(AudioObjectID)); return v; }
static NSString *texto(AudioObjectID o, AudioObjectPropertySelector s) { CFStringRef r = nullptr; return leer(o, dir(s), r) && r ? CFBridgingRelease(r) : @""; }

struct Conexion {
  std::vector<AudioObjectID> taps; AudioObjectID agg = 0; AudioDeviceIOProcID io = nullptr; Motor motor; Canal *mem = nullptr; int pares = 0, canales = 0; double sr = 48000; bool activa = false; std::vector<float> plano; UInt32 maxf = 4096;
};
static Conexion gC;

static OSStatus proceso(AudioObjectID, const AudioTimeStamp *, const AudioBufferList *in, const AudioTimeStamp *, AudioBufferList *out, const AudioTimeStamp *ot, void *) {
  Conexion &c = gC; for (UInt32 i = 0; i < out->mNumberBuffers; i++) memset(out->mBuffers[i].mData, 0, out->mBuffers[i].mDataByteSize);
  // Los taps son los últimos buffers de entrada; antes van las entradas propias del equipo.
  const UInt32 nt = (UInt32)c.taps.size(); if (in->mNumberBuffers < nt) { gError = 1; return noErr; }
  const AudioBuffer *tb = &in->mBuffers[in->mNumberBuffers - nt]; UInt32 nf = tb[0].mDataByteSize / sizeof(float) / (tb[0].mNumberChannels ?: 1); if (!nf) return noErr; if (nf > c.maxf) nf = c.maxf;
  float *P = c.plano.data(); memset(P, 0, sizeof(float) * c.pares * 2 * c.maxf); int ch = 0;
  for (UInt32 b = 0; b < nt; b++) { const float *s = (const float *)tb[b].mData; const UInt32 nc = tb[b].mNumberChannels; for (UInt32 k = 0; k < nc && ch < c.pares * 2; k++, ch++) if (s) for (UInt32 i = 0; i < nf; i++) P[ch * c.maxf + i] = s[i * nc + k]; }
  float pk = gPico.load(std::memory_order_relaxed); for (int k = 0; k < c.pares * 2; k++) for (UInt32 i = 0; i < nf; i++) pk = fmaxf(pk, fabsf(P[k * c.maxf + i])); gPico.store(pk, std::memory_order_relaxed);
  gVueltas.fetch_add(1, std::memory_order_relaxed);
  if (!c.activa) return noErr;                      // primera etapa: solo escucha, rekordbox sigue sonando directo
  for (int i = 0; i < NP; i++) c.motor.p[i] = gP[i].load(std::memory_order_relaxed);
  const double bpm = gBpm.load(), t = hostMs(ot->mFlags & kAudioTimeStampHostTimeValid ? ot->mHostTime : mach_absolute_time()), b0 = gB0.load() + (t - gT0.load()) * bpm / 60000; c.motor.bpm = (float)bpm; const float niv = c.motor.p[NIVEL];
  for (int k = 0; k < c.pares; k++) { float *L = P + 2 * k * c.maxf, *R = L + c.maxf; if (niv != 1) for (UInt32 i = 0; i < nf; i++) { L[i] *= niv; R[i] *= niv; } c.motor.par(k, L, R, (int)nf, b0); }
  ch = 0; for (UInt32 b = 0; b < out->mNumberBuffers; b++) { AudioBuffer &o = out->mBuffers[b]; float *d = (float *)o.mData; const UInt32 nc = o.mNumberChannels; for (UInt32 k = 0; k < nc; k++, ch++) if (ch < c.pares * 2 && d) for (UInt32 i = 0; i < nf && (i * nc + k) * sizeof(float) < o.mDataByteSize; i++) d[i * nc + k] = P[ch * c.maxf + i]; }
  return noErr;
}
static void cerrar() {
  Conexion &c = gC; if (c.agg && c.io) { AudioDeviceStop(c.agg, c.io); AudioDeviceDestroyIOProcID(c.agg, c.io); } c.io = nullptr;
  if (c.agg) AudioHardwareDestroyAggregateDevice(c.agg); c.agg = 0;
  if (@available(macOS 14.2, *)) for (AudioObjectID t : c.taps) AudioHardwareDestroyProcessTap(t); c.taps.clear();
}
static NSString *abrir(AudioObjectID rb, AudioObjectID dev, bool activa) API_AVAILABLE(macos(14.2)) {
  Conexion &c = gC; cerrar(); NSString *uid = texto(dev, kAudioDevicePropertyDeviceUID); if (!uid.length) return @"no encuentro el equipo de audio";
  auto streams = lista(dev, dir(kAudioDevicePropertyStreams, kAudioObjectPropertyScopeOutput)); if (streams.empty()) return @"el equipo no tiene salidas";
  NSMutableArray *tl = [NSMutableArray array]; int canales = 0;
  for (size_t i = 0; i < streams.size(); i++) {
    CATapDescription *d = [[CATapDescription alloc] initWithProcesses:@[@(rb)] andDeviceUID:uid withStream:(NSInteger)i];
    d.name = @"BrainRolls"; d.privateTap = YES; d.muteBehavior = activa ? CATapMutedWhenTapped : CATapUnmuted; AudioObjectID t = 0;
    if (OSStatus e = AudioHardwareCreateProcessTap(d, &t)) { cerrar(); return [NSString stringWithFormat:@"macOS no dejó tomar el audio (%d)", (int)e]; }
    c.taps.push_back(t); AudioStreamBasicDescription f = {}; leer(t, dir(kAudioTapPropertyFormat), f); canales += f.mChannelsPerFrame;
    [tl addObject:@{@kAudioSubTapUIDKey: d.UUID.UUIDString, @kAudioSubTapDriftCompensationKey: @NO}];
  }
  NSDictionary *ag = @{@kAudioAggregateDeviceNameKey: @"BrainRolls", @kAudioAggregateDeviceUIDKey: [@"com.brainwasher77.brainrolls." stringByAppendingString:NSUUID.UUID.UUIDString], @kAudioAggregateDeviceMainSubDeviceKey: uid, @kAudioAggregateDeviceIsPrivateKey: @YES, @kAudioAggregateDeviceIsStackedKey: @NO, @kAudioAggregateDeviceTapAutoStartKey: @YES, @kAudioAggregateDeviceSubDeviceListKey: @[@{@kAudioSubDeviceUIDKey: uid}], @kAudioAggregateDeviceTapListKey: tl};
  if (OSStatus e = AudioHardwareCreateAggregateDevice((__bridge CFDictionaryRef)ag, &c.agg)) { c.agg = 0; cerrar(); return [NSString stringWithFormat:@"no pude armar la conexión (%d)", (int)e]; }
  UInt32 bf = 128; AudioObjectPropertyAddress a = dir(kAudioDevicePropertyBufferFrameSize); AudioObjectSetPropertyData(c.agg, &a, 0, nullptr, sizeof bf, &bf);
  Float64 sr = 48000; leer(c.agg, dir(kAudioDevicePropertyNominalSampleRate), sr); c.sr = sr; c.canales = canales; const int pares = (canales + 1) / 2;
  if (pares < 1 || pares > 8) { cerrar(); return @"formato de canales no soportado"; }
  if (c.pares != pares) { free(c.mem); c.mem = (Canal *)calloc(pares, sizeof(Canal)); c.pares = pares; } c.motor.iniciar(c.mem, pares, (float)sr); c.plano.assign(pares * 2 * c.maxf, 0); c.activa = activa;
  if (AudioDeviceCreateIOProcID(c.agg, proceso, nullptr, &c.io) || AudioDeviceStart(c.agg, c.io)) { cerrar(); return @"no pude iniciar el audio"; }
  return nil;
}
static double latencia(AudioObjectID dev) { UInt32 f = 0, l = 0, s = 0; leer(gC.agg, dir(kAudioDevicePropertyBufferFrameSize), f); leer(dev, dir(kAudioDevicePropertyLatency, kAudioObjectPropertyScopeOutput), l); leer(dev, dir(kAudioDevicePropertySafetyOffset, kAudioObjectPropertyScopeOutput), s); return (2.0 * f + s) / gC.sr * 1000; }

int main(int argc, char **argv) { @autoreleasepool {
  signal(SIGPIPE, SIG_IGN);
  const float ini[NP] = {0, 0, .5f, .5f, 0, .5f, .5f, .5f, 0, 1, 1}; for (int i = 0; i < NP; i++) gP[i] = ini[i];
  if (@available(macOS 14.2, *)) {} else { decir(@{@"estado": @"error", @"texto": @"Necesitas macOS 14.2 o más nuevo para poner efectos a la canción."}); return 2; }
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{ char b[256]; while (fgets(b, sizeof b, stdin)) { int n; float v; double x, y, z; if (sscanf(b, "p %d %f", &n, &v) == 2 && n >= 0 && n < NP && std::isfinite(v)) gP[n] = v; else if (sscanf(b, "t %lf %lf %lf", &x, &y, &z) == 3 && x > 30 && x < 300) { const double ahora = NSDate.date.timeIntervalSince1970 * 1000; gT0 = hostMs(mach_absolute_time()) - (ahora - z); gB0 = y; gBpm = x; } else if (!strncmp(b, "fin", 3)) break; } dispatch_async(dispatch_get_main_queue(), ^{ cerrar(); exit(0); }); });
  __block AudioObjectID dev = 0; __block int etapa = 0, quieto = 0, silencio = 0; __block uint64_t vv = 0; __block pid_t pid = 0; __block AudioObjectID rb = 0; __block NSString *equipo = @""; __block Float64 sr0 = 0;
  const bool prueba = argc > 1 && !strcmp(argv[1], "--prueba");
  dispatch_source_t reloj = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, dispatch_get_main_queue()); dispatch_source_set_timer(reloj, DISPATCH_TIME_NOW, 250 * NSEC_PER_MSEC, 20 * NSEC_PER_MSEC);
  dispatch_source_set_event_handler(reloj, ^{ if (@available(macOS 14.2, *)) {
    if (etapa) { AudioObjectID d2 = 0; auto l = lista(rb, dir(kAudioProcessPropertyDevices, kAudioObjectPropertyScopeOutput)); for (AudioObjectID x : l) if (x == dev) d2 = x; Float64 s2 = 0; leer(dev, dir(kAudioDevicePropertyNominalSampleRate), s2);
      if (kill(pid, 0) != 0 || !d2 || s2 != sr0) { cerrar(); etapa = 0; decir(@{@"estado": @"buscando"}); return; } }
    if (!etapa) {
      NSRunningApplication *app = [NSRunningApplication runningApplicationsWithBundleIdentifier:@"com.pioneerdj.rekordboxdj"].firstObject; if (!app) { decir(@{@"estado": @"sin-rekordbox"}); if (prueba) exit(0); return; }
      pid = app.processIdentifier; rb = 0; AudioObjectPropertyAddress a = dir(kAudioHardwarePropertyTranslatePIDToProcessObject); UInt32 n = sizeof rb; AudioObjectGetPropertyData(kAudioObjectSystemObject, &a, sizeof pid, &pid, &n, &rb);
      auto l = rb ? lista(rb, dir(kAudioProcessPropertyDevices, kAudioObjectPropertyScopeOutput)) : std::vector<AudioObjectID>(); if (l.empty()) { decir(@{@"estado": @"sin-audio"}); return; }
      dev = l[0]; equipo = texto(dev, kAudioObjectPropertyName); leer(dev, dir(kAudioDevicePropertyNominalSampleRate), sr0); gPico = 0; NSString *e = abrir(rb, dev, false); if (e) { decir(@{@"estado": @"error", @"texto": e}); exit(3); } etapa = 1; silencio = 0; decir(@{@"estado": @"escuchando", @"equipo": equipo}); return;
    }
    const float pk = gPico.exchange(0); const uint64_t v = gVueltas.load(); quieto = v == vv ? quieto + 1 : 0; vv = v;
    if (quieto > 8) { cerrar(); etapa = 0; quieto = 0; return; }
    if (etapa == 1) { if (pk > .0005f) { NSString *e = abrir(rb, dev, true); if (e) { decir(@{@"estado": @"error", @"texto": e}); exit(3); } etapa = 2; decir(@{@"estado": @"activo", @"equipo": equipo, @"canales": @(gC.canales), @"hz": @(gC.sr), @"ms": @(latencia(dev))}); } else if (++silencio % 8 == 0) decir(@{@"estado": @"esperando", @"equipo": equipo}); }
    else decir(@{@"pico": @(pk)});
  } });
  dispatch_resume(reloj); signal(SIGTERM, SIG_IGN); dispatch_source_t ts = dispatch_source_create(DISPATCH_SOURCE_TYPE_SIGNAL, SIGTERM, 0, dispatch_get_main_queue()); dispatch_source_set_event_handler(ts, ^{ cerrar(); exit(0); }); dispatch_resume(ts);
  dispatch_main();
} }
