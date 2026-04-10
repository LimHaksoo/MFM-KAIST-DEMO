interface Props {
  autoDemo: boolean
  onToggleAuto: () => void
}

export default function FooterNote({ autoDemo, onToggleAuto }: Props) {
  return (
    <footer className="footer">
      <span className="footer__note">※ 전시용 데모로, 표시 결과는 사전 annotation 기반 시뮬레이션입니다.</span>
      <label className="footer__auto" onClick={onToggleAuto}>
        자동 데모
        <button
          className={`footer__toggle${autoDemo ? ' footer__toggle--on' : ''}`}
          aria-label="자동 데모 토글"
        />
      </label>
    </footer>
  )
}
