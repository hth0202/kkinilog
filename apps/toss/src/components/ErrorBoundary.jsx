import { Component } from 'react';
import { Button } from '@toss/tds-mobile';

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
    return (
      <div className="toss-section" style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 16, textAlign: 'center' }}>
        <strong style={{ fontSize: 18 }}>화면을 불러오지 못했어요</strong>
        <p className="toss-muted">일시적인 오류예요. 다시 불러오면 기록은 그대로 유지돼요.</p>
        <Button size="medium" color="primary" onClick={() => window.location.reload()}>
          다시 불러오기
        </Button>
      </div>
    );
  }
}
