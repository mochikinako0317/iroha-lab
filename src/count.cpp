// Exact count of perfect pangrams (exact covers of the 46 kana) over a word list.
// Input lines: <mask> <weight>. Output: number of covers counted by kana-set (each set once)
// and by kana string (sets weighted by the number of distinct strings), plus DP state count.
// DP: f(rem) = sum_{w: minbit(w)=minbit(rem), w subset rem} weight(w) * f(rem ^ w),
// with bits renumbered so the rarest kana is bit 0 (every cover is decomposed exactly once).
#include <bits/stdc++.h>
using namespace std;
typedef unsigned __int128 u128; typedef unsigned long long u64;
struct Val { u128 sets, strs; };
static string s128(u128 x){ if(!x) return "0"; string s; while(x){ s+=char('0'+x%10); x/=10;} reverse(s.begin(),s.end()); return s; }
int NB = 46; vector<vector<pair<u64,u64>>> byMin; // (mask, weight)
// open addressing hash
struct Table { vector<u64> k; vector<Val> v; size_t n=0, cap;
  Table(size_t c):cap(c){k.assign(cap,~0ULL); v.resize(cap);} 
  size_t idx(u64 x) const { x^=x>>33; x*=0xff51afd7ed558ccdULL; x^=x>>33; return x&(cap-1);} 
  void grow(){ vector<u64> ok; vector<Val> ov; ok.swap(k); ov.swap(v); cap*=2; k.assign(cap,~0ULL); v.resize(cap); n=0;
    for(size_t i=0;i<ok.size();i++) if(ok[i]!=~0ULL) put(ok[i],ov[i]); }
  Val* get(u64 x){ size_t i=idx(x); while(k[i]!=~0ULL){ if(k[i]==x) return &v[i]; i=(i+1)&(cap-1);} return nullptr; }
  void put(u64 x, Val val){ if((n+1)*10>cap*7) grow(); size_t i=idx(x); while(k[i]!=~0ULL){ if(k[i]==x){v[i]=val;return;} i=(i+1)&(cap-1);} k[i]=x; v[i]=val; n++; }
};
Table memo(1<<20);
Val f(u64 rem){
  if(!rem) return {1,1};
  if(Val* p=memo.get(rem)) return *p;
  int b=__builtin_ctzll(rem); Val r{0,0};
  for(auto& [w,wt]: byMin[b]) if(!(w & ~rem)){ Val s=f(rem^w); r.sets+=s.sets; r.strs+=s.strs*wt; }
  memo.put(rem,r); return r;
}
int main(int argc,char**argv){
  ifstream in(argv[1]); vector<pair<u64,u64>> W; u64 m,w; while(in>>m>>w) W.push_back({m,w});
  u64 full = argc>2 ? stoull(argv[2]) : ((1ULL<<NB)-1); // optional: target set (in original bit order)
  vector<long> freq(NB,0); for(auto&[m,w]:W) for(int i=0;i<NB;i++) if(m>>i&1) freq[i]++;
  vector<int> ord(NB); iota(ord.begin(),ord.end(),0);
  stable_sort(ord.begin(),ord.end(),[&](int a,int b){return freq[a]<freq[b];});
  vector<int> rk(NB); for(int i=0;i<NB;i++) rk[ord[i]]=i;
  auto remap=[&](u64 x){ u64 y=0; for(int i=0;i<NB;i++) if(x>>i&1) y|=1ULL<<rk[i]; return y; };
  byMin.assign(NB,{}); for(auto&[m,w]:W){ u64 y=remap(m); if(y & ~remap(full)) continue; byMin[__builtin_ctzll(y)].push_back({y,w}); }
  auto t0=chrono::steady_clock::now();
  Val r=f(remap(full));
  double sec=chrono::duration<double>(chrono::steady_clock::now()-t0).count();
  printf("sets %s\nstrings %s\nstates %zu\nseconds %.1f\n", s128(r.sets).c_str(), s128(r.strs).c_str(), memo.n, sec);
}
