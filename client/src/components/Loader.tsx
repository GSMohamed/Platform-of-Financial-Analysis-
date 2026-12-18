export default function Loader({ text }: { text?: string }) {
  return (
    <div className="loader">
      <div className="spinner" />
      <span>{text || '…'}</span>
    </div>
  )
}
