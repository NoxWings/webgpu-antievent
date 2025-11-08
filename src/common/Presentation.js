import Reveal from 'reveal.js';
import Highlight from 'reveal.js/plugin/highlight/highlight.esm';
import Markdown from 'reveal.js/plugin/markdown/markdown.esm';
import Math from 'reveal.js/plugin/math/math.esm';
import Notes from 'reveal.js/plugin/notes/notes.esm';
import Zoom from 'reveal.js/plugin/zoom/zoom.esm';

export class Presentation {
    constructor(parent, slideFilenames) {
        this._revealElement = document.createElement('div');
        this._revealElement.classList.add('reveal');
        parent.appendChild(this._revealElement);

        this._slidesElement = document.createElement('div');
        this._slidesElement.classList.add('slides');
        this._revealElement.appendChild(this._slidesElement);

        slideFilenames.forEach(slideName => {
            const slideElement = document.createElement('section');
            const extension = slideName.split('.').pop().toLowerCase();
            const attribute = (extension == 'md') ? 'data-markdown' : 'data-html';

            slideElement.setAttribute(attribute, './slides/' + slideName);

            this._slidesElement.appendChild(slideElement);
        });

        this._pageLoading = this.fetchPages();
    }

    async fetchPages() {
        const sections = document.querySelectorAll('section[data-html]');
        await Promise.all(Array.from(sections).map(async section => {

            // Fetch html
            const file = section.getAttribute('data-html');
            const response = await fetch(file);
            const html = await response.text();
            section.innerHTML = html;

            // Execute scripts
            const scripts = section.querySelectorAll('script')
            await Promise.all(Array.from(scripts).map(async oldScript => {
                const newScript = document.createElement('script');
                Array.from(oldScript.attributes).forEach(attr =>
                    newScript.setAttribute(attr.name, attr.value
                ));
                newScript.appendChild(document.createTextNode(oldScript.innerHTML));

                oldScript.parentNode.replaceChild(newScript, oldScript);
            }));
        }));
    }

    async run() {
        // Wait for html to be loaded before initializing reveal
        await this._pageLoading;

        this.deck = new Reveal({
            plugins: [Highlight, Markdown, Math, Notes, Zoom],
        });

        this.deck.initialize({
            hash: true,

            width: 16*85,
            height: 8*85,
            // margin: 0,
            // center: false,
            transition: "none",
            // backgroundTransition: "none",
            progress: false,
            controls: 'speaker-only',
            controlsTutorial: false,
            navigationMode: "linear",
            slideNumber: 'c/t',
            // slideNumber: false
            // viewDistance: 2,

        });

        this.deck.on("fragmentshown", (evt) => {
            evt.fragments
                .filter(fragment => fragment.classList.contains("scroll-into-view"))
                .forEach(fragment => {
                    const options = { behavior: 'smooth', block: 'nearest' };
                    if (fragment.classList.contains("block-center")) options.block = "center";
                    if (fragment.classList.contains("block-end")) options.block = "end";
                    fragment.scrollIntoView(options);
                });
        });

        // Expose this for scenes to use
        window.deck = this.deck;
    }
}
