class ErrorBoundary extends React.Component {
  constructor(props){super(props);this.state={hasError:false,error:null,at:"",sent:null}}
  static getDerivedStateFromError(error){return{hasError:true,error}}
  componentDidCatch(error,info){TEL.fault(`${String(error)} @ ${String(error&&error.stack||"").split("\n").slice(0,3).join(" ").replace(/\s+/g," ")}`);this.setState({at:String(info&&info.componentStack||"").split("\n").map(x=>x.trim()).filter(Boolean).slice(0,6).join(" < ")})}
  // v1.1.6: the error goes out as a bug report when the player presses the button (the same route as Settings → Feedback); the save is not attached
  send(){const e=this.state.error;this.setState({sent:"wait"});
    TEL.feedback({kind:"bug",text:`[crash] ${String(e)}\n${String(e&&e.stack||"").split("\n").slice(1,5).join("\n")}\n${this.state.at}`.slice(0,1900),info:{v:CHANGE_LOGS[0].ver,w:window.innerWidth,h:window.innerHeight,lang:_lang}})
      .then(ok=>this.setState({sent:ok?"ok":"no"}))}
  render(){const{hasError,error,sent}=this.state;if(!hasError)return this.props.children;
    return <div className="err-pg"><h2>Game Error</h2><pre data-notr="">{String(error)}</pre>
      {/removeChild|insertBefore/.test(String(error))&&<p>This usually comes from the browser's own translation. Turn it off for this site (the game has its own Vietnamese in Settings), then reload.</p>}
      <button className="btn btn--primary" onClick={()=>location.reload()}>Reload</button>
      <button className="btn" disabled={sent==="wait"||sent==="ok"} onClick={()=>this.send()}>{sent==="ok"?"Sent. Thank you":sent==="wait"?"Sending…":sent==="no"?"Could not send. Try again":"Send this error"}</button>
      <p>Sends the text above, the game version and the screen size.</p></div>}
}

window.homaLoaded=true;
// v1.1.6h: errors outside of React, and promises nobody waited for
window.addEventListener("error",e=>{if(e.message)TEL.fault(`${e.message} @ ${String(e.error&&e.error.stack||`${e.lineno}:${e.colno}`).split("\n").slice(0,3).join(" ").replace(/\s+/g," ")}`)});
window.addEventListener("unhandledrejection",e=>TEL.fault(`promise: ${String(e.reason&&e.reason.stack||e.reason).split("\n").slice(0,3).join(" ").replace(/\s+/g," ")}`));
// v1.0.3: first-launch language choice sits above whatever screen is open
function LangGate(){const[l,setL]=useState(_lang);
  if(l)return null;
  return <LangPickModal onPick={k=>{applyLang(k);setL(k);window.dispatchEvent(new Event("homa-lang"))}}/>}
ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(ErrorBoundary,null,React.createElement(React.Fragment,null,React.createElement("div",{className:"world"}),React.createElement(App),React.createElement(SheetHost),React.createElement(HelpHost),React.createElement(LangGate))));
