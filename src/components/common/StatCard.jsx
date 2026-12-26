import GlassCard from "../ui/glass/GlassCard";
export default function StatCard({icon:Icon,label,value,positive=false,negative=false}) {
  return <GlassCard className="stat-card"><Icon size={16}/><span className="card-label">{label}</span><strong className={positive?"positive":negative?"negative":""}>{value}</strong></GlassCard>;
}