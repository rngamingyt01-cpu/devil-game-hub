const fs = require('fs');
const p = 'website/src/screens/Login.tsx';
let s = fs.readFileSync(p, 'utf8');

const re = /  \/\/ Already signed in: skip the animation on reloads, otherwise replay it once\.\r?\n  useEffect\(\) \{\r?\n    if \(status !== 'signedIn'\) return;\r?\n    if \(sessionStorage\.getItem\(ANIM_FLAG\) === '1'\) \{\r?\n      navigate\('\/', \{ replace: true \}\);\r?\n      return;\r?\n    \}/;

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
    }`;

if (!re.test(s)) { console.error('NO MATCH'); process.exit(1); }
s = s.replace(re, neu);
fs.writeFileSync(p, s);
console.log('done');
