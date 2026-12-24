/**
 * Zoomed in with two fingers, one finger has to move the view. The full-screen parts keep a drag to
 * themselves and the phrase page takes it for a swipe to the next phrase, so while he's zoomed in
 * <html data-zoomed> makes them let go (app.css, phrases/useSwipe). iPhones ignore the phone's text
 * size on a web page: zooming is how someone makes the small print bigger there.
 */
export function watchZoom(): void {
  const view = typeof window === 'undefined' ? null : window.visualViewport
  view?.addEventListener('resize', () => document.documentElement.toggleAttribute('data-zoomed', view.scale > 1.05))
}

export const isZoomed = (): boolean => document.documentElement.hasAttribute('data-zoomed')
