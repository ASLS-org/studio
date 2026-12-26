import EventBus from '@/plugins/eventbus';
import ShowPackage from '@/models/DMX/show.package';

/** How long the browser has to start the download before its link goes (ms) */
const LINK_MS = 60000;

/**
 * Exports the show: one `.asls` file, downloaded. When it can't be written, the reason is reported
 *
 * @param {Show} show
 * @param {Array<Object>} [assets] the files to put in it (ShowPackage.assets)
 * @returns {Promise<Boolean>} whether it was
 */
export default async function exportShow(show, assets = []) {
  try {
    const file = await ShowPackage.write(show.genShowFile(), assets);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `${show.name}.asls`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), LINK_MS);
    return true;
  } catch (err) {
    EventBus.emit('app_error', new Error(`The show was not exported: ${err?.message || err}.`));
    return false;
  }
}
