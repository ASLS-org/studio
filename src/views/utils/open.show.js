import EventBus from '@/plugins/eventbus';

/**
 * Opens another show (a file, a template, a version), then reloads the page: the views start
 * afresh on it. When it can't be opened, the show is still the one Studio had: the reason is
 * reported and nothing reloads
 *
 * @param {Object} view the calling component's `{ $show, $view }`
 * @param {Function} open opens the show (async), rejects when it can't
 */
export default async function openShow({ $show, $view }, open) {
  try {
    await open();
    window.location.reload();
  } catch (err) {
    // The show was loaded again in place, unless the file was refused before that
    if ($show.loading.state) {
      $view.reset();
      $show.loading.state = false;
    }
    EventBus.emit('app_error', err);
  }
}
