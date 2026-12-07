// Fewest-words perfect pangram: iterative deepening exact-cover search.
// Pivot = remaining kana with fewest fitting words (MRV); bound: remaining words needed >= ceil(|rem|/Lmax).
// Memo: for each rem, the largest budget proven insufficient. Enumerates all optimal covers (by kana set).
// Usage: minwords masks.txt [max_print]
#include <bits/stdc++.h>
using namespace std; typedef unsigned long long u64;
const int NB=46; vector<u64> W; vector<vector<int>> byK(NB); unordered_map<u64,int> fail; long found=0; long maxPrint; vector<u64> path;
const char* K="あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん";
string show(u64 m){ string s; for(int i=0;i<NB;i++) if(m>>i&1) s+=string(K+3*i,3); return s; }
int Lmax=0; long nodes=0;
// returns number of covers of rem with exactly `budget` words or fewer? we need exact: covers using <= budget words
bool dfs(u64 rem,int budget){
  nodes++;
  if(!rem){ found++; if(found<=maxPrint){ for(u64 w:path) printf("[%s]",show(w).c_str()); printf("\n"); } return true; }
  if(budget==0) return false;
  int pc=__builtin_popcountll(rem);
  // bound with max length of fitting words
  auto it=fail.find(rem); if(it!=fail.end() && it->second>=budget) return false;
  int cnt[NB]={0}; u64 co[NB]={0}; int lm=0;
  for(u64 w:W) if(!(w&~rem)){ lm=max(lm,__builtin_popcountll(w)); for(u64 x=w;x;x&=x-1){int i=__builtin_ctzll(x); cnt[i]++; co[i]|=w;} }
  int best=-1,bc=INT_MAX;
  for(int i=0;i<NB;i++) if(rem>>i&1){ if(!cnt[i]) return false; if(cnt[i]<bc){bc=cnt[i];best=i;} }
  if((long)lm*budget<pc) return false;
  // greedy independent set in the co-occurrence graph: pairwise never in one fitting word -> separate words
  { int ord[NB],n=0; for(int i=0;i<NB;i++) if(rem>>i&1) ord[n++]=i;
    sort(ord,ord+n,[&](int a,int b){return __builtin_popcountll(co[a])<__builtin_popcountll(co[b]);});
    u64 blocked=0; int ind=0; for(int t=0;t<n;t++){ int i=ord[t]; if(blocked>>i&1) continue; ind++; blocked|=co[i]; }
    if(ind>budget){ int&f=fail[rem]; f=max(f,budget); return false; } }
  bool any=false;
  for(int j:byK[best]) if(!(W[j]&~rem)){ path.push_back(W[j]); if(dfs(rem^W[j],budget-1)) any=true; path.pop_back(); }
  if(!any){ int&f=fail[rem]; f=max(f,budget); }
  return any;
}
int main(int argc,char**argv){
  ifstream in(argv[1]); maxPrint=argc>2?atol(argv[2]):20; u64 m,w; while(in>>m>>w) W.push_back(m);
  sort(W.begin(),W.end(),[](u64 a,u64 b){return __builtin_popcountll(a)>__builtin_popcountll(b);});
  for(size_t j=0;j<W.size();j++) for(int i=0;i<NB;i++) if(W[j]>>i&1) byK[i].push_back(j);
  for(int k=1;k<=46;k++){ found=0; nodes=0; auto t=chrono::steady_clock::now(); dfs((1ULL<<NB)-1,k);
    printf("budget %d: covers(<=k words, by kana set) %ld  nodes %ld  %.1fs\n",k,found,nodes,chrono::duration<double>(chrono::steady_clock::now()-t).count()); fflush(stdout);
    if(found) break; }
}
