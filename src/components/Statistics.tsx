import {useMemo} from 'react';
import type {Solve} from '../data/solves';
import {statistics,formatStatistic} from '../core/statistics';
export function Statistics({solves}:{solves:Solve[]}) {
 const stats=useMemo(()=>statistics(solves),[solves]);
 return <dl className="timer-statistics" aria-label="Solve statistics">{([['ao5','Ao5'],['ao12','Ao12'],['pb','Personal best']] as const).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{formatStatistic(stats[key])}</dd></div>)}</dl>;
}
