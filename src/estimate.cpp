// Unbiased estimate of the number of perfect pangrams (exact covers) over a word list.
// Knuth-style random descent along the "rarest remaining kana" pivot tree, with exact
// counting (memoised DP) once at most R kana remain. Reports mean and standard error.
// Usage: estimate masks.txt samples R [target_mask] [seed]
#include <bits/stdc++.h>
using namespace std; typedef unsigned long long u64;
int NB=46; vector<vector<pair<u64,double>>> byMin;
unordered_map<u64,pair<long double,long double>> memo; // rem -> (sets, strings)
pair<long double,long double> exact(u64 rem){
  if(!rem) return {1,1};
  auto it=memo.find(rem); if(it!=memo.end()) return it->second;
  int b=__builtin_ctzll(rem); long double a=0,s=0;
  for(auto&[w,wt]:byMin[b]) if(!(w&~rem)){ auto r=exact(rem^w); a+=r.first; s+=r.second*wt; }
  return memo[rem]={a,s};
}
int main(int argc,char**argv){
  ifstream in(argv[1]); long N=atol(argv[2]); int R=atoi(argv[3]);
  u64 full = argc>4 && string(argv[4])!="all" ? stoull(argv[4]) : ((1ULL<<NB)-1);
  u64 seed = argc>5 ? stoull(argv[5]) : 12345;
  double C = argc>6 ? atof(argv[6]) : 1.0; // importance: P(w) ∝ wt^alpha * C^{-|w|}? we use C^{|w|-1} favouring long words when C>1
  vector<pair<u64,double>> W; u64 m; double w; while(in>>m>>w) W.push_back({m,w});
  vector<long> freq(NB,0); for(auto&[m,w]:W) for(int i=0;i<NB;i++) if(m>>i&1) freq[i]++;
  vector<int> ord(NB); iota(ord.begin(),ord.end(),0); stable_sort(ord.begin(),ord.end(),[&](int a,int b){return freq[a]<freq[b];});
  vector<int> rk(NB); for(int i=0;i<NB;i++) rk[ord[i]]=i;
  auto remap=[&](u64 x){u64 y=0; for(int i=0;i<NB;i++) if(x>>i&1) y|=1ULL<<rk[i]; return y;};
  u64 F=remap(full); byMin.assign(NB,{});
  for(auto&[m,w]:W){u64 y=remap(m); if(y&~F) continue; byMin[__builtin_ctzll(y)].push_back({y,w});}
  mt19937_64 rng(seed); long double sa=0,sa2=0,ss=0,ss2=0; long hits=0; vector<pair<u64,double>> cand; vector<double> pw;
  for(long t=0;t<N;t++){
    u64 rem=F; long double ma=1,ms=1; bool dead=false;
    while(__builtin_popcountll(rem)>R){
      int b=__builtin_ctzll(rem); cand.clear();
      for(auto&p:byMin[b]) if(!(p.first&~rem)) cand.push_back(p);
      if(cand.empty()){dead=true;break;}
      double tot=0; pw.clear(); for(auto&p:cand){ double q=pow(C,__builtin_popcountll(p.first)-1); pw.push_back(q); tot+=q; }
      double u=uniform_real_distribution<double>(0,tot)(rng); size_t i=0; for(;i+1<cand.size();i++){ u-=pw[i]; if(u<0) break; }
      auto&p=cand[i]; long double inv=tot/pw[i]; ma*=inv; ms*=inv*p.second; rem^=p.first;
    }
    long double xa=0,xs=0; if(!dead){ auto r=exact(rem); xa=ma*r.first; xs=ms*r.second; if(r.first>0) hits++; }
    sa+=xa; sa2+=xa*xa; ss+=xs; ss2+=xs*xs;
  }
  auto rep=[&](const char*name,long double s,long double s2){ long double mu=s/N, var=s2/N-mu*mu, se=sqrtl(max((long double)0,var)/N);
    printf("%s %.4Le  ±%.4Le (rel %.2f%%)\n",name,mu,se,(double)(100*se/mu)); };
  rep("sets   ",sa,sa2); rep("strings",ss,ss2);
  printf("samples %ld, nonzero %ld, memo %zu\n",N,hits,memo.size());
}
