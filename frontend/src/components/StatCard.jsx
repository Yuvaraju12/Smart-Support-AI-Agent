
export default function StatCard({
  title,
  value,
  icon: Icon,
  color = '#bff881',
  description
}) {
  return (
    <div className="bg-[#151e30] border border-slate-800 rounded-2xl p-5 hover:border-indigo-500/50 transition-all duration-300">

      <div className="flex items-center justify-between mb-5">

        <p className="text-sm text-slate-400 font-medium">
          {title}
        </p>

        <div
          className="p-3 rounded-xl"
          style={{
            backgroundColor: `${color}20`,
            color: color
          }}
        >
          {Icon && <Icon size={22} />}
        </div>

      </div>

      <h2 className="text-3xl font-bold text-white">
        {value}
      </h2>

      <p className="text-xs text-slate-500 mt-3">
        {description}
      </p>

    </div>
  )
}
