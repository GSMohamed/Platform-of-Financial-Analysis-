import type { StepOut } from '../api/types'

export default function Stepper({ steps }: { steps: StepOut[] }) {
  return (
    <div className="stepper">
      {steps.map((s, i) => (
        <div key={i} className={`step ${s.status}`}>
          <div className="step-dot">{s.status === 'done' ? '✓' : s.status === 'error' ? '!' : i + 1}</div>
          <div>
            <div className="step-title">{s.step}</div>
            <div className="step-summary">{s.summary}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
