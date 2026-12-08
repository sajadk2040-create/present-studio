import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** پیام جایگزین در صورت خطا */
  title?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * محافظ ساده: اگر رندر بخشی (مثلاً مودال نقشه) خطا بدهد، به‌جای صفحه‌ی خالی
 * پیام روشن نشان می‌دهد تا کاربر بداند چه شده و بتواند ببندد.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error): void {
    if (typeof console !== 'undefined') {
      console.error('[present-studio]', error);
    }
  }

  private reset = (): void => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="modal-backdrop">
        <div className="modal" role="alertdialog" aria-modal="true">
          <header className="modal-head">
            <div>
              <h2>{this.props.title ?? 'مشکلی پیش آمد'}</h2>
              <p>این بخش باز نشد؛ متن خطا برای پیگیری در زیر آمده است.</p>
            </div>
          </header>
          <div className="modal-body">
            <pre className="error-trace" dir="ltr">
              {error.message}
            </pre>
          </div>
          <footer className="modal-foot">
            <button type="button" className="primary-btn" onClick={this.reset}>
              بستن و تلاش دوباره
            </button>
          </footer>
        </div>
      </div>
    );
  }
}
