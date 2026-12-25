// The battle engine. Everything in src/engine/ runs the same in the browser and in the Hero Board server
// (tools/build_worker.js), so nothing here may touch the page: no document, storage, sound or React.
// Sounds are requested through sfx(); the browser plugs its player in with setEngineSfx (audio/audio.js), the server leaves it empty.
let _engineSfx=null;
function setEngineSfx(f){_engineSfx=f}
function sfx(name,arg){if(_engineSfx)_engineSfx(name,arg)}
function hush(fn){const f=_engineSfx;_engineSfx=null;try{return fn()}finally{_engineSfx=f}}   // v1.1.6d: battles in the background make no sound
