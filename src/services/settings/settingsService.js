const KEY="market-intelligence-settings";
export function loadSettings(defaults){try{return {...defaults,...JSON.parse(localStorage.getItem(KEY)||"{}")};}catch{return defaults;}}
export function saveSettings(settings){localStorage.setItem(KEY,JSON.stringify(settings));}
export function clearSettings(){localStorage.removeItem(KEY);}