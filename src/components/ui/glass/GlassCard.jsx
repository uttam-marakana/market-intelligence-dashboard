export default function GlassCard({children,className="",variant="",...props}) {
  return <div className={`glass-card glass-${variant} ${className}`} {...props}>{children}</div>;
}
