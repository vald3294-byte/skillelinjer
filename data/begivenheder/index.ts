// Læg en ny JSON-fil her for at tilføje begivenheder.
import a from './1936-1945.json'; import b from './1946-1991.json'; import c from './1992-2010.json'; import d from './2011-2026.json'; import e from './generelle.json';
export default [...a, ...b, ...c, ...d, ...e] as any[];
