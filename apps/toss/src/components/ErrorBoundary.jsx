import { Component } from 'react';

// TDSMobileAITProvider 바깥에서도 떠야 하므로 TDS 컴포넌트를 쓰지 않는다.
export function LoadError({ title }) {
  return (
    <div className="toss-section" style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 16, textAlign: 'center' }}>
      <strong style={{ fontSize: 18 }}>{title}</strong>
      <p className="toss-muted" style={{ margin: 0 }}>저장한 기록은 그대로 있어요. 다시 불러와주세요.</p>
      <button type="button" className="toss-chip active-care" onClick={() => window.location.reload()}>
        다시 불러오기
      </button>
    </div>
  );
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Toss app UI error:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return <LoadError title="화면을 불러오지 못했어요" />;
  }
}
