const fs = require('fs');
const p = 'website/src/screens/Login.tsx';
let s = fs.readFileSync(p,'utf8');

const old = `  // Already signed in: skip the animation on reloads, otherwise replay it once.
  useEffect(() => {
    if (status !== 'signedIn') return;
    if (sessionStorage.getItem(ANIM_FLAG) === '1') {
      navigate('/', { replace: true });
      return;
    }
    if (started.current) return;
    started.current = true;
    setStage('loading');`;

const neu = `  // Show the login animation on every fresh sign-in. Only skip it on a
  // reload where the user was already signed in (flag present on mount).
  const initialStatus = useRef(status);
  useEffect(() => {
    if (status !== 'signedIn') return;
    const reloadSkip =
      initialStatus.current === 'signedIn' &&
      sessionStorage.getItem(ANIM_FLAG) === '1';
    if (reloadSkip) {
      navigate('/', { replace: true });
      return;
    }
    if (started.current) return;
    started.current = true;
    setStage('loading');`;

if (!s.includes(old)) { console.log('OLD NOT FOUND'); process.exit(1); }
s = s.replace(old, neu);
fs.writeFileSync(p, s);
console.log('done');
