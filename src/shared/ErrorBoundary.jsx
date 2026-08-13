import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info);
  }

  handleRetry = () => {
    this.setState({ error: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (error) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-[#07070f] px-6 font-['Cairo'] text-white"
        >
          <div className="max-w-md rounded-3xl border border-red-500/25 bg-red-500/10 p-6 text-center">
            <h1 className="mb-2 text-lg font-black">حدث خطأ غير متوقع</h1>
            <p className="mb-4 text-sm font-bold text-white/70">
              {this.props.fallbackMessage || 'تعذّر عرض الصفحة. جرّب إعادة المحاولة أو تحديث المتصفح.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={this.handleRetry}
                className="rounded-2xl bg-white px-5 py-2.5 text-sm font-black text-gray-900"
              >
                إعادة المحاولة
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="rounded-2xl border border-white/25 px-5 py-2.5 text-sm font-black text-white"
              >
                تحديث الصفحة
              </button>
              <button
                type="button"
                onClick={() => window.location.assign(this.props.homePath || '/')}
                className="rounded-2xl px-5 py-2.5 text-sm font-black text-white/70 underline"
              >
                {this.props.homeLabel || 'العودة للرئيسية'}
              </button>
            </div>
            <details className="mt-4 text-right text-xs text-white/50">
              <summary className="cursor-pointer font-bold">تفاصيل الخطأ</summary>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-xl bg-black/30 p-2 text-left text-[11px] text-red-300">
                {error?.message || String(error)}
              </pre>
            </details>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
