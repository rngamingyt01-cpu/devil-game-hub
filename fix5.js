const fs = require('fs');
const p = 'website/src/screens/Login.tsx';
let s = fs.readFileSync(p, 'utf8');
s = s.replace("  // Show login animation on every fresh sign-in.\\r\\n  const initialStatus = useRef(status);\\r\\n  useEffect", "  // Show login animation on every fresh sign-in.\n  const initialStatus = useRef(status);\n  useEffect");
fs.writeFileSync(p, s);
console.log('ok');
