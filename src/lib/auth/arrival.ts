/** Where the browser keeps, for one page load, that the user has just signed in. */
export const ARRIVING_KEY = "arriving";

/** Marks `<html>` before the first paint, for as long as the halves uncover the app. */
export const SET_ARRIVING = `try{if(sessionStorage.getItem("${ARRIVING_KEY}")){sessionStorage.removeItem("${ARRIVING_KEY}");const root=document.documentElement;root.dataset.arriving="";root.addEventListener("animationend",({animationName})=>{if(animationName==="uncover")delete root.dataset.arriving})}}catch{}`;
