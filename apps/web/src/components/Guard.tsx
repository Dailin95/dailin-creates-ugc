import { Component, type ReactNode } from 'react';

/** Si una pantalla falla, se queda el menú y se puede volver a Inicio: nunca una pantalla en blanco. */
export class Guard extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: '' };
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e.message : 'Error' };
  }
  componentDidCatch(e: unknown) {
    // Una parte de la app que ya no existe: hay una versión nueva.
    if (/import|chunk|module script/i.test(e instanceof Error ? e.message : '')) window.dispatchEvent(new Event('dc:old-version'));
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card" role="alert">
        <h2>Esta pantalla tuvo un problema</h2>
        <p>Lo que ya estaba guardado sigue ahí.</p>
        <p className="muted">{this.state.error}</p>
        <div className="actions">
          <a className="btn pink" href={`${import.meta.env.BASE_URL}centro`}>Volver a Inicio</a>
          <button type="button" className="btn ghost" onClick={() => this.setState({ error: '' })}>Probar otra vez</button>
        </div>
      </div>
    );
  }
}
