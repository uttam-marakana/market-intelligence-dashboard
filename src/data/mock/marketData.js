export const marketCards = [
  { symbol:"NIFTY 50", instrumentKey:"NSE_INDEX|Nifty 50", value:24212.35, change:.82, regime:"Bullish" },
  { symbol:"BANK NIFTY", instrumentKey:"NSE_INDEX|Nifty Bank", value:52348.20, change:.46, regime:"Constructive" },
  { symbol:"SENSEX", instrumentKey:"BSE_INDEX|SENSEX", value:79214.60, change:.71, regime:"Bullish" },
  { symbol:"RELIANCE", instrumentKey:"NSE_EQ|INE002A01018", value:1435.20, change:-.28, regime:"Range" },
  { symbol:"TCS", instrumentKey:"NSE_EQ|INE467B01029", value:3268.40, change:.34, regime:"Bullish" },
  { symbol:"HDFCBANK", instrumentKey:"NSE_EQ|INE040A01034", value:1982.75, change:-.12, regime:"Neutral" }
];

export const segmentChart = [
  {time:"09:15",value:24102},{time:"10:00",value:24156},{time:"11:00",value:24205},
  {time:"12:00",value:24182},{time:"13:00",value:24238},{time:"14:00",value:24202},
  {time:"15:00",value:24212}
];

export const optionChain = [
  {strike:24050,callOI:118000,putOI:76000,callChange:-7,putChange:16,callPremium:196.40,putPremium:208.75},
  {strike:24100,callOI:142000,putOI:89000,callChange:-5,putChange:19,callPremium:165.85,putPremium:179.20},
  {strike:24150,callOI:154000,putOI:108000,callChange:2,putChange:14,callPremium:137.60,putPremium:151.35},
  {strike:24200,callOI:168000,putOI:121000,callChange:7,putChange:11,callPremium:112.25,putPremium:126.80},
  {strike:24250,callOI:196000,putOI:134000,callChange:12,putChange:4,callPremium:89.70,putPremium:105.15},
  {strike:24300,callOI:221000,putOI:146000,callChange:18,putChange:-4,callPremium:70.35,putPremium:87.90},
  {strike:24350,callOI:188000,putOI:118000,callChange:15,putChange:-6,callPremium:54.80,putPremium:73.45},
  {strike:24400,callOI:176000,putOI:101000,callChange:9,putChange:-8,callPremium:41.25,putPremium:61.30}
];
