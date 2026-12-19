// One fixed, legal practice deck. The lesson has no access to a real match.
(function(root){
  'use strict';
  const R=typeof module!=='undefined'?require('./rules.js'):root.Rush;
  const human=[7,6,5,4,8,9, 7,4,8,9,6,3,12];
  // chip / rank(s) / rainbow destination
  const scripts=[
    [[0,2,2],[1,1],[2,3],[3,9,2], [0,6],[2,12],[1,9],[3,11,0]],
    [[1,3],[0,5],[2,1],[3,11,1], [0,4],[1,11],[2,13],[3,10,2]],
    [[2,5],[3,1,1],[1,6],[0,8], [3,5,2],[0,10],[2,10],[1,12]]
  ];
  const index=g=>(g.round-1)*4+g.turn-1;
  function prepare(g){
    const pool=R.deck.slice();
    const take=(n,row)=>{
      const i=pool.findIndex(c=>c.value===n&&(row==null||c.row===row));
      if(i<0)throw Error('Missing practice card '+n);
      return pool.splice(i,1)[0];
    };
    const hands=[human.map((n,i)=>take(n,[0,1,2,3,3,0,2,1,0,2,3,1,3][i])),...scripts.map(list=>list.flatMap(([chip,n,k])=>chip===3||!k?[take(n)]:[take(n),take(k)]))];
    for(const [seat,hand] of hands.entries()){
      while(hand.length<13)hand.push(pool.pop());
      g.players[seat].hand=hand.slice(0,6);
    }
    g.draw=Array.from({length:7},(_,i)=>hands.map(hand=>hand[i+6])).flat();
    // The scripted two pair spends four cards. Deal its two extra draws
    // after every seat has received the ordinary turn-six card.
    if(g.options.fullChains)g.draw.splice(5*4,0,...pool);
    else g.draw.push(...pool);
    g.tutorial=true;
  }
  function lock(g,first){
    const bots=scripts.map((line,i)=>{
      const [chip,n,k]=line[index(g)],seat=i+1,hand=g.players[seat].hand;
      const card=hand.find(c=>c.value===n);
      const b={seat,chip,pot:chip===3?k:chip,card};
      if(chip!==3&&k)b.second=hand.find(c=>c.value===k&&c!==card);
      return b;
    });
    R.lockAll(g,[first,...bots]);
    g.sealed=bots;
  }
  const api={prepare,index,lock};
  if(typeof module!=='undefined')module.exports=api;
  else root.Lesson=api;
})(globalThis);
