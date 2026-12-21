import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="app-shell min-h-dvh flex flex-col items-center justify-center px-6 text-center bg-surface-warm text-ink">
        <h1 className="text-title font-bold mb-2">화면을 불러오지 못했어요</h1>
        <p className="text-13 text-muted leading-relaxed mb-6">
          일시적인 오류예요. 다시 불러오면 기록은 그대로 유지돼요.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-tap px-6 rounded-xl bg-primary text-bg font-bold text-caption shadow-primary"
        >
          다시 불러오기
        </button>
      </div>
    );
  }
}
