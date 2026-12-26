export const journalTrades = [
  {
    id:"trade-001",instrument:"NIFTY 50",direction:"Short",setup:"Breakdown",status:"Closed",
    entry:24212,stop:24265,target:24080,quantity:50,plannedRisk:2650,plannedReward:6600,rr:2.49,
    pnl:4280,outcome:"Win",createdAt:"2026-08-25",
    thesis:"Price remained below the pivot while call positioning was concentrated around 24300.",
    evidence:["Below pivot","Call OI buildup","PCR below 1"],
    invalidation:"Sustained acceptance above 24300",
    executionQuality:8,emotions:["Patient","Confident"],mistakes:[],
    notes:"Entry was taken after confirmation instead of anticipating the breakdown."
  },
  {
    id:"trade-002",instrument:"BANK NIFTY",direction:"Long",setup:"Support / Resistance",status:"Closed",
    entry:52080,stop:51920,target:52400,quantity:15,plannedRisk:2400,plannedReward:4800,rr:2,
    pnl:-1650,outcome:"Loss",createdAt:"2026-08-22",
    thesis:"Price defended intraday support while put positioning increased.",
    evidence:["Support held","Put OI buildup"],
    invalidation:"Break below 51920",
    executionQuality:5,emotions:["FOMO"],mistakes:["Early entry"],
    notes:"Entered before confirmation and exited after support failed."
  },
  {
    id:"trade-003",instrument:"RELIANCE",direction:"Long",setup:"Trend continuation",status:"Planned",
    entry:1435,stop:1418,target:1472,quantity:100,plannedRisk:1700,plannedReward:3700,rr:2.18,
    pnl:null,outcome:null,createdAt:"2026-08-25",
    thesis:"Higher-timeframe trend remains constructive and price is holding above the breakout zone.",
    evidence:["Higher highs","Volume expansion","Bullish regime"],
    invalidation:"Loss of 1418 support",
    executionQuality:null,emotions:[],mistakes:[],notes:""
  }
];

export const setupTypes = ["Breakout","Breakdown","Trend continuation","Reversal","Range","Support / Resistance","Options positioning","Other"];