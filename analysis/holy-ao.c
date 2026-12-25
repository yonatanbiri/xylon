// ambient occlusion per vertex for the head scan: ao part parts < in.bin > out.bin (one share of the vertices)
// in: int32 nv, ni; float pos[3nv], nrm[3nv]; uint16 idx[ni]; out: float ao[nv]
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
int main(int argc, char **argv) {
  int part = atoi(argv[1]), parts = atoi(argv[2]);
  int h[2]; fread(h, 4, 2, stdin); int nv = h[0], ni = h[1], nt = ni / 3;
  float *P = malloc(nv * 12), *N = malloc(nv * 12), *T = malloc(nt * 36); unsigned short *I = malloc(ni * 2);
  fread(P, 12, nv, stdin); fread(N, 12, nv, stdin); fread(I, 2, ni, stdin);
  for (int t = 0; t < nt; t++) for (int k = 0; k < 3; k++) { float *a = P + 3 * I[3*t], *b = P + 3 * I[3*t+k]; for (int c = 0; c < 3; c++) T[9*t+3*k+c] = k ? b[c] - a[c] : a[c]; }
  const int R = 160;
  for (int v = nv * part / parts; v < nv * (part + 1) / parts; v++) {
    float *n = N + 3*v; float o[3]; for (int c = 0; c < 3; c++) o[c] = P[3*v+c] + n[c] * 0.012f;
    float t1[3] = {fabsf(n[0]) < .9f ? 1.f : 0.f, fabsf(n[0]) < .9f ? 0.f : 1.f, 0}; float d = t1[0]*n[0]+t1[1]*n[1]; for (int c=0;c<3;c++) t1[c]-=d*n[c];
    float l = sqrtf(t1[0]*t1[0]+t1[1]*t1[1]+t1[2]*t1[2]); for (int c=0;c<3;c++) t1[c]/=l;
    float t2[3] = {n[1]*t1[2]-n[2]*t1[1], n[2]*t1[0]-n[0]*t1[2], n[0]*t1[1]-n[1]*t1[0]};
    float open = 0;
    for (int r = 0; r < R; r++) {
      float u = (r + .5f) / R, ph = r * 2.399963f + v * 0.7f, s = sqrtf(u), z = sqrtf(1 - u), D[3];
      for (int c=0;c<3;c++) D[c] = t1[c]*s*cosf(ph) + t2[c]*s*sinf(ph) + n[c]*z;
      float best = 3.f;
      for (int t = 0; t < nt; t++) {
        float *q = T + 9*t, *a = q+3, *b = q+6;
        float px = D[1]*b[2]-D[2]*b[1], py = D[2]*b[0]-D[0]*b[2], pz = D[0]*b[1]-D[1]*b[0];
        float det = a[0]*px+a[1]*py+a[2]*pz; if (fabsf(det) < 1e-9f) continue; float iv = 1/det;
        float sx=o[0]-q[0], sy=o[1]-q[1], sz=o[2]-q[2];
        float U = (sx*px+sy*py+sz*pz)*iv; if (U<0||U>1) continue;
        float qx=sy*a[2]-sz*a[1], qy=sz*a[0]-sx*a[2], qz=sx*a[1]-sy*a[0];
        float V=(D[0]*qx+D[1]*qy+D[2]*qz)*iv; if (V<0||U+V>1) continue;
        float tt=(b[0]*qx+b[1]*qy+b[2]*qz)*iv; if (tt>1e-3f && tt<best) best=tt;
      }
      open += best >= 3.f ? 1.f : sqrtf(best/3.f)*.6f;
    }
    float ao = open / R; fwrite(&ao, 4, 1, stdout);
  }
}
