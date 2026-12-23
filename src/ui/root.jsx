class ErrorBoundary extends React.Component {
  constructor(props){super(props);this.state={hasError:false,error:null}}
  static getDerivedStateFromError(error){return{hasError:true,error}}
  render(){
    if(this.state.hasError){
      return React.createElement('div',{className:'err-pg'},
        React.createElement('h2',null,'Game Error'),
        React.createElement('pre',{"data-notr":""},String(this.state.error)),
        /removeChild|insertBefore/.test(String(this.state.error))&&React.createElement('p',null,
          "This usually comes from the browser's own translation. Turn it off for this site (the game has its own Vietnamese in Settings), then reload."),
        React.createElement('button',{onClick:()=>location.reload()},'Reload')
      );
    }
    return this.props.children;
  }
}

window.homaLoaded=true;
// v1.0.3: first-launch language choice sits above whatever screen is open
function LangGate(){const[l,setL]=useState(_lang);
  if(l)return null;
  return <LangPickModal onPick={k=>{applyLang(k);setL(k);window.dispatchEvent(new Event("homa-lang"))}}/>}
ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(ErrorBoundary,null,React.createElement(React.Fragment,null,React.createElement("div",{className:"world"}),React.createElement(App),React.createElement(SheetHost),React.createElement(HelpHost),React.createElement(LangGate))));
