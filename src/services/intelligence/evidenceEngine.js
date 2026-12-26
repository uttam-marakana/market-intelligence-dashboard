export function buildEvidence({structure,indicators,options}) {
  const evidence=[];
  if(structure.trend!=='neutral') evidence.push({type:'structure',title:`${structure.trend} market structure`,description:`Price structure is ${structure.trend} with a ${structure.regime} regime.`,score:structure.trend==='bullish'?1:-1});
  if(structure.rsi!=null) evidence.push({type:'momentum',title:`RSI ${structure.rsi.toFixed(1)}`,description:structure.rsi>60?'Momentum is strong but extended.':structure.rsi<40?'Momentum is weak.':'Momentum is balanced.',score:structure.rsi>55?1:structure.rsi<45?-1:0});
  if(options?.pcr!=null) evidence.push({type:'options',title:`PCR ${options.pcr.toFixed(2)}`,description:options.pcr>1?'Put positioning dominates call OI.': 'Call positioning dominates put OI.',score:options.pcr>1?1:-1});
  if(options?.support!=null) evidence.push({type:'options',title:`Put-OI support ${options.support}`,description:'Highest put open interest is treated as an initial support reference.',score:1});
  if(options?.resistance!=null) evidence.push({type:'options',title:`Call-OI resistance ${options.resistance}`,description:'Highest call open interest is treated as an initial resistance reference.',score:-1});
  return evidence;
}
