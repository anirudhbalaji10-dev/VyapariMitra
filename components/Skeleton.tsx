export default function Skeleton() {
  return <div aria-busy="true" aria-label="Loading"><div className="sk" style={{ height: 32, width: '40%' }} /><div className="stats">{[0, 1, 2, 3].map((i) => <div key={i} className="sk" style={{ height: 84 }} />)}</div><div className="sk" style={{ height: 180 }} /></div>;
}
