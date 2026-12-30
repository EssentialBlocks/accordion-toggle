/**
 * Icon helpers from the controls frontend bundle (`window.eb_frontend`).
 *
 * If that bundle is blocked or deferred (an optimiser, a firewall) the destructuring
 * used to throw and no accordion on the page could open. Fall back to helpers that
 * keep the stored class and let the accordion work without icon swapping.
 */
const ebFrontend = window.eb_frontend || {};
const EBGetIconClass =
    typeof ebFrontend.EBGetIconClass === "function"
        ? ebFrontend.EBGetIconClass
        : (value) => (typeof value === "string" ? value : "");
const EBGetIconType =
    typeof ebFrontend.EBGetIconType === "function"
        ? ebFrontend.EBGetIconType
        : (value) =>
            typeof value === "string" && value.indexOf("dashicons") !== -1
                ? "dashicon"
                : "fontawesome";

document.addEventListener("DOMContentLoaded", function (event) {
    let accordions = document.querySelectorAll(
        ".eb-accordion-container > .eb-accordion-inner"
    );

    // Return if there is no accoridion block
    if (!accordions) return;

    for (let x = 0;x < accordions.length;x++) {
        let accordion = accordions[x].parentElement;
        let transitionDuration = Number(accordion.getAttribute('data-transition-duration'));
        // Only blocks on the 1.3.1 design carry this attribute (see `designVersion`).
        let isLatestDesign = Number(accordion.getAttribute("data-design-version") || 0) >= 2;
        let accordionWrapper = accordion.children[0].children;

        let titleNodes = [];
        Array.from(accordionWrapper).forEach(function (item) {
            titleNodes.push(item.querySelector(".eb-accordion-title-wrapper"));
        });

        titleNodes.forEach(function (item, index) {
            let uniqueId = Math.random().toString(36).substr(2, 7);
            item.setAttribute("id", "eb-accordion-header-" + uniqueId);
            item.setAttribute(
                "aria-controls",
                "eb-accordion-panel-" + uniqueId
            );
            item.setAttribute("aria-expanded", false);
            item.setAttribute("role", "button");
            let contentWrapper = item.nextElementSibling;
            contentWrapper.setAttribute("id", "eb-accordion-panel-" + uniqueId);
            contentWrapper.setAttribute(
                "aria-labelledby",
                "eb-accordion-header-" + uniqueId
            );
            contentWrapper.setAttribute("role", "region");
            item.addEventListener("keydown", function (event) {
                let key = event.which.toString();
                let ctrlModifier = event.ctrlKey && key.match(/33|34/);
                if (key.match(/38|40/) || ctrlModifier) {
                    let direction = key.match(/34|40/) ? 1 : -1;
                    let length = titleNodes.length;
                    let newIndex = (index + length + direction) % length;
                    titleNodes[newIndex].focus();
                    event.preventDefault();
                } else if (key.match(/35|36/)) {
                    switch (key) {
                        case "36":
                            titleNodes[0].focus();
                            break;
                        case "35":
                            titleNodes[titleNodes.length - 1].focus();
                            break;
                    }
                    event.preventDefault();
                }
            });
        });

        let contentNodes = [];
        Array.from(accordionWrapper).forEach(function (item) {
            contentNodes.push(
                item.querySelector(".eb-accordion-content-wrapper")
            );
        });

        let hide = "eb-accordion-hidden";
        //  add a className after the domcontent has been loaded
        accordion.classList.add("eb_accdn_loaded");

        // Get all data attributes
        let accordionType = accordion.getAttribute("data-accordion-type");

        /**
         * "Horizontal Accordion" type. The items become vertical title bars laid out
         * in a row and the open one expands sideways. All of that is CSS keyed off
         * the type class, so this type never slides a panel's height - which is why
         * every height-setting path below is skipped while it is active.
         *
         * Below the tablet breakpoint the row would be too narrow to read, so the
         * class comes off and the block behaves as an ordinary vertical accordion.
         * That is re-checked on resize, not just at load, because the leftover
         * inline styles of either mode have to be cleared when it changes.
         */
        const TABLET_BREAKPOINT = 1024;
        const HORIZONTAL_CLASS = "eb-accordion-type-horizontal";
        const HORIZONTAL_OPEN_CLASS = "eb-accordion-horizontal-open";
        const isHorizontalType = accordionType === "horizontal";

        function horizontalActive() {
            return (
                isHorizontalType && accordion.classList.contains(HORIZONTAL_CLASS)
            );
        }

        /**
         * Clear whatever the other mode left on the panels and restate the collapsed
         * ones: coming out of horizontal they carry nothing, so without this they
         * would all be open; going into it they still carry slideUp()'s height and
         * display, which would keep them shut.
         */
        function resetPanelStyles() {
            let horizontal = horizontalActive();
            contentNodes.forEach(function (node) {
                if (!node) return;
                cancelPendingSlide(node);
                [
                    "height",
                    "display",
                    "overflow",
                    "padding-top",
                    "padding-bottom",
                    "margin-top",
                    "margin-bottom",
                    "transition-duration",
                    "transition-property",
                ].forEach(function (property) {
                    node.style.removeProperty(property);
                });
                if (node.getAttribute("data-collapsed") === "false") return;
                if (!horizontal) {
                    node.style.height = "0px";
                    node.style.display = "none";
                }
            });
        }

        function syncHorizontalClass() {
            let on = window.innerWidth > TABLET_BREAKPOINT;
            if (on === accordion.classList.contains(HORIZONTAL_CLASS)) return;
            accordion.classList.toggle(HORIZONTAL_CLASS, on);
            // The open-item marker belongs to horizontal alone: drop it on the way
            // out, and on the way back in restate it from whichever panel is open,
            // or the item left open while narrow would come back collapsed.
            Array.from(accordionWrapper).forEach(function (item) {
                let panel = item.querySelector(".eb-accordion-content-wrapper");
                let isOpen =
                    panel && panel.getAttribute("data-collapsed") === "false";
                item.classList.toggle(HORIZONTAL_OPEN_CLASS, on && isOpen);
            });
            resetPanelStyles();
        }

        if (isHorizontalType) {
            // save() always writes the class; take it off when it does not fit.
            if (window.innerWidth <= TABLET_BREAKPOINT) {
                accordion.classList.remove(HORIZONTAL_CLASS);
            }
            window.addEventListener("resize", syncHorizontalClass);
        }

        for (let i = 0;i < contentNodes.length;i++) {
            if (!horizontalActive()) {
                contentNodes[i].style.height = "0px";
            }
        }
        const testEl = document.createElement("span");

        /**
         * "Accordion With Image" type. save() leaves the image container empty -
         * it cannot read the items' attributes - so the <img> is created here
         * from the open item's data-image-url and swapped on each click.
         */
        const IMAGE_FADE_MS = 300;
        let imageContainer =
            accordionType === "image"
                ? accordion.querySelector(":scope > .eb-accordion-image-container")
                : null;

        function getItemImage(titleNode) {
            if (!titleNode) return null;
            let url = titleNode.getAttribute("data-image-url");
            if (!url) return null;
            return {
                url: url,
                alt: titleNode.getAttribute("data-image-alt") || "",
            };
        }

        function swapAccordionImage(titleNode) {
            if (!imageContainer) return;
            let image = getItemImage(titleNode);
            if (!image) return;

            let img = imageContainer.querySelector("img");
            if (!img) {
                img = document.createElement("img");
                img.setAttribute("src", image.url);
                img.setAttribute("alt", image.alt);
                imageContainer.appendChild(img);
                return;
            }
            if (img.getAttribute("src") === image.url) return;

            img.classList.add("eb-image-fade-out");
            window.setTimeout(function () {
                img.setAttribute("src", image.url);
                img.setAttribute("alt", image.alt);
                img.classList.remove("eb-image-fade-out");
            }, IMAGE_FADE_MS);
        }
        let tabIcon = accordion.getAttribute("data-tab-icon") || "_ _";
        let expandedIcon =
            accordion.getAttribute("data-expanded-icon") || "_ _";

        tabIcon = EBGetIconClass(tabIcon);
        expandedIcon = EBGetIconClass(expandedIcon);

        // Seperate fontawesome 5 prefix and postfix classes.
        let faTabPrefix = tabIcon.split(" ")[0];
        let faTabPostfix = "fontawesome" === EBGetIconType(tabIcon) ? tabIcon.split(" ")[1] : tabIcon.split(" ")[2];
        let faExpandPrefix = expandedIcon.split(" ")[0];
        let faExpandPostfix = "fontawesome" === EBGetIconType(expandedIcon) ? expandedIcon.split(" ")[1] : expandedIcon.split(" ")[2];

        function changeIcon(clickedTab) {
            // Replace tab icon with expanded or vice versa
            let iconNode =
                clickedTab.querySelector(".eb-accordion-icon") || testEl;
            let isExpanded = iconNode.classList.contains(faExpandPostfix);
            if (isExpanded) {
                if ("dashicon" === EBGetIconType(faExpandPostfix)) {
                    iconNode.classList.remove('dashicons');
                }
                iconNode.classList.remove(faExpandPrefix, faExpandPostfix);
                if ("dashicon" === EBGetIconType(faTabPostfix)) {
                    iconNode.classList.add('dashicons');
                }
                iconNode.classList.add(faTabPrefix, faTabPostfix);

            } else {
                if ("dashicon" === EBGetIconType(faTabPostfix)) {
                    iconNode.classList.remove('dashicons');
                }
                iconNode.classList.remove(faTabPrefix, faTabPostfix);
                if ("dashicon" === EBGetIconType(faExpandPostfix)) {
                    iconNode.classList.add('dashicons');
                }
                iconNode.classList.add(faExpandPrefix, faExpandPostfix);
            }
        }

        /**
         * Apply the initial open / closed state without animating the styling.
         *
         * The saved markup has no `eb-accordion-hidden` class, so until this runs every
         * item matches the "expanded" rules (Expanded Tab background, title and icon
         * colours, Expanded Accordion box). Adding the class to the closed items below
         * used to start each title's and item's own CSS transition (0.5s by default),
         * so on every page load the closed items visibly faded from the expanded
         * colours to their normal ones. Transitions on the items and titles are
         * suspended while the initial classes are set and restored on the next frames.
         * The panels' slide is driven by slideUp() / slideDown() and is not affected.
         */
        const initialStyleNodes = [];
        for (let i = 0;i < accordionWrapper.length;i++) {
            initialStyleNodes.push(accordionWrapper[i]);
            if (titleNodes[i]) {
                initialStyleNodes.push(titleNodes[i]);
            }
        }
        initialStyleNodes.forEach(function (node) {
            node.style.setProperty("transition", "none", "important");
        });

        let horizontalBoot = horizontalActive();
        for (let i = 0;i < accordionWrapper.length;i++) {
            let clickable = accordionWrapper[i].getAttribute("data-clickable");
            if (clickable == "true") {
                contentNodes[i].setAttribute("data-collapsed", "false");
                if (titleNodes[i]) {
                    titleNodes[i].setAttribute("aria-expanded", "true");
                }
                if (horizontalBoot) {
                    accordionWrapper[i].classList.add(HORIZONTAL_OPEN_CLASS);
                } else {
                    slideDown(contentNodes[i], transitionDuration);
                }
                changeIcon(
                    contentNodes[i].parentElement.querySelector(
                        ".eb-accordion-title-wrapper"
                    )
                );
            } else {
                contentNodes[i].setAttribute("data-collapsed", "true");
                if (!horizontalBoot) {
                    slideUp(contentNodes[i], transitionDuration);
                }
                contentNodes[i].parentElement.classList.add(hide);
            }
        }

        // Commit the initial styles, then hand transitions back to the stylesheet so
        // clicks animate as before.
        accordion.offsetHeight; // eslint-disable-line no-unused-expressions
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
                initialStyleNodes.forEach(function (node) {
                    node.style.removeProperty("transition");
                });
            });
        });

        function changeAllExpandIcons(accordion) {
            let iconNodes = accordion.querySelectorAll(".eb-accordion-icon");
            // Replace expand icon with tab icon & change color
            for (let i = 0;i < iconNodes.length;i++) {
                if (iconNodes[i].classList.contains(faExpandPostfix)) {
                    iconNodes[i].classList.remove(
                        faExpandPrefix,
                        faExpandPostfix
                    );
                    iconNodes[i].classList.add(faTabPrefix, faTabPostfix);
                }
            }
        }

        // Show the open item's image on load, or the first one that has an image.
        if (imageContainer) {
            let initialTitle = null;
            for (let i = 0;i < titleNodes.length;i++) {
                if (!getItemImage(titleNodes[i])) continue;
                if (!initialTitle) initialTitle = titleNodes[i];
                if (
                    contentNodes[i] &&
                    contentNodes[i].getAttribute("data-collapsed") === "false"
                ) {
                    initialTitle = titleNodes[i];
                    break;
                }
            }
            swapAccordionImage(initialTitle);
        }

        // Take action based on accordion type
        accordionType === "toggle"
            ? setToggleAction(titleNodes)
            : setAccordionAction(titleNodes);

        /**
         * Open the item whose anchor (Advanced > HTML anchor on the item) matches the
         * URL hash, on load and whenever the hash changes - as the Essential Blocks
         * accordion does. Only acts on a collapsed item, so a link never closes one.
         */
        function openItemFromHash() {
            let hash = window.location.hash ? window.location.hash.substr(1) : "";
            if (!hash) return;
            try {
                hash = decodeURIComponent(hash);
            } catch (e) {
                // Keep the raw hash when it is not valid URI encoding.
            }
            titleNodes.forEach(function (titleNode) {
                if (!titleNode || titleNode.parentElement.getAttribute("id") !== hash) return;
                let contentNode = titleNode.nextElementSibling;
                if (contentNode && contentNode.getAttribute("data-collapsed") === "true") {
                    accordionType === "toggle"
                        ? onToggleTabClick.call(titleNode)
                        : onAccordionTabClick.call(titleNode);
                }
            });
        }
        openItemFromHash();
        window.addEventListener("hashchange", openItemFromHash);

        /**
         * Latest-design blocks only: when an opened item is taller than the viewport,
         * bring its title back into view once it has finished opening, so the reader
         * is not left in the middle of the content.
         */
        function scrollTitleIntoViewIfTall(clickedTab, contentNode) {
            if (!isLatestDesign) return;
            window.setTimeout(function () {
                if (contentNode.getAttribute("data-collapsed") !== "false") return;
                if (contentNode.offsetHeight <= window.innerHeight) return;
                let top = clickedTab.getBoundingClientRect().top;
                if (top < 0 || top > window.innerHeight) {
                    window.scrollTo({
                        top: top + window.pageYOffset - 10,
                        behavior: "smooth",
                    });
                }
            }, transitionDuration + 20);
        }

        /**
         * Opt-in, off unless data-scroll-on-open says otherwise (Scroll to Top on
         * Open). An item above the clicked one that is open and taller than the
         * viewport drags the whole page up when it closes, so the title the reader
         * just clicked ends up somewhere off screen. With the setting on, that item
         * is closed first and the page taken to the top, and only then does the
         * ordinary click run.
         *
         * This is the one piece of the Essential Blocks accordion's scroll stack
         * worth having; theirs runs unconditionally, which would change how every
         * existing page behaves. scrollTitleIntoViewIfTall() above stays as it is
         * and covers the gentler case of the clicked item itself being tall.
         */
        let scrollOnOpen =
            accordion.getAttribute("data-scroll-on-open") === "true";

        function findOpenAccordionAbove(clickedTab) {
            let sibling = clickedTab.parentElement.previousElementSibling;
            while (sibling) {
                if (sibling.querySelector(".eb-accordion-title-wrapper")) {
                    let panel = sibling.querySelector(
                        ".eb-accordion-content-wrapper"
                    );
                    if (
                        panel &&
                        panel.getAttribute("data-collapsed") === "false"
                    ) {
                        return sibling;
                    }
                }
                sibling = sibling.previousElementSibling;
            }
            return null;
        }

        /** Closes the open item above when it is taller than the viewport. */
        function collapseTallItemAbove(clickedTab) {
            let above = findOpenAccordionAbove(clickedTab);
            if (!above) return false;

            let panel = above.querySelector(".eb-accordion-content-wrapper");
            if (!panel || panel.offsetHeight <= window.innerHeight) return false;

            // Instantly: the page is about to scroll, so there is nothing to watch.
            slideUp(panel, 0);
            panel.setAttribute("data-collapsed", "true");
            above.classList.add(hide);

            let aboveTitle = above.querySelector(".eb-accordion-title-wrapper");
            if (aboveTitle) {
                aboveTitle.setAttribute("aria-expanded", "false");
                changeIcon(aboveTitle);
            }
            return true;
        }

        // Toggle action here
        function setToggleAction(titleNodes) {
            for (let i = 0;i < titleNodes.length;i++) {
                let selectedTab = titleNodes[i];

                (function (selectedTab) {
                    selectedTab.addEventListener("click", onToggleTabClick);
                    selectedTab.addEventListener("keydown", function (event) {
                        if (event.key === " " || event.key === "Enter") {
                            event.preventDefault();
                            onToggleTabClick.call(selectedTab);
                        }
                    });
                })(selectedTab);
            }
        }

        function onToggleTabClick(event) {
            let clickedTab = this;
            let contentNode = this.nextElementSibling;
            let isCollapsed =
                contentNode.getAttribute("data-collapsed") === "true";

            if (isCollapsed) {
                slideDown(contentNode, transitionDuration);
                contentNode.setAttribute("data-collapsed", "false");
                clickedTab.setAttribute("aria-expanded", "true");
                clickedTab.parentElement.classList.remove(hide);
                scrollTitleIntoViewIfTall(clickedTab, contentNode);
            } else {
                slideUp(contentNode, transitionDuration);
                contentNode.setAttribute("data-collapsed", "true");
                clickedTab.setAttribute("aria-expanded", "false");
                clickedTab.parentElement.classList.add(hide);
            }
            // Change tab icon
            changeIcon(clickedTab);
        }

        // Accordion action here
        function setAccordionAction(titleNodes) {
            for (let i = 0;i < titleNodes.length;i++) {
                let selectedTab = titleNodes[i];
                (function (selectedTab) {
                    selectedTab.addEventListener("click", onAccordionTabClick);
                    selectedTab.addEventListener("keydown", function (event) {
                        if (event.key === " " || event.key === "Enter") {
                            event.preventDefault();
                            onAccordionTabClick.call(selectedTab);
                        }
                    });
                })(selectedTab);
            }
        }

        /**
         * Horizontal click. One panel open at a time, expressed only as classes and
         * data-collapsed: the width and fade are CSS transitions, so nothing slides,
         * and nothing scrolls the page either.
         */
        function onHorizontalTabClick() {
            let clickedTab = this;
            let contentNode = clickedTab.nextElementSibling;
            let wrapper = clickedTab.parentElement;
            let wasCollapsed =
                contentNode.getAttribute("data-collapsed") === "true";

            changeAllExpandIcons(accordion);

            Array.from(accordionWrapper).forEach(function (item) {
                item.classList.add(hide);
                item.classList.remove(HORIZONTAL_OPEN_CLASS);
                let panel = item.querySelector(".eb-accordion-content-wrapper");
                if (panel) {
                    panel.setAttribute("data-collapsed", "true");
                }
            });
            titleNodes.forEach(function (titleNode) {
                if (titleNode) {
                    titleNode.setAttribute("aria-expanded", "false");
                }
            });

            if (wasCollapsed) {
                contentNode.setAttribute("data-collapsed", "false");
                clickedTab.setAttribute("aria-expanded", "true");
                wrapper.classList.remove(hide);
                wrapper.classList.add(HORIZONTAL_OPEN_CLASS);
                swapAccordionImage(clickedTab);
                // changeAllExpandIcons() has just reset every icon to the tab icon,
                // so one toggle here marks the open item and closing needs none.
                changeIcon(clickedTab);
            }
        }

        function onAccordionTabClick() {
            if (horizontalActive()) {
                return onHorizontalTabClick.call(this);
            }
            let clickedTab = this;

            // Only on the way open: closing an item moves nothing above it.
            if (
                scrollOnOpen &&
                clickedTab.nextElementSibling.getAttribute("data-collapsed") ===
                    "true" &&
                collapseTallItemAbove(clickedTab)
            ) {
                scrollToPageTop(function () {
                    runAccordionClick(clickedTab);
                });
                return;
            }

            runAccordionClick(clickedTab);
        }

        function runAccordionClick(clickedTab) {
            Array.from(accordionWrapper).forEach((item) => {
                item.classList.add(hide);
            });
            let contentNode = clickedTab.nextElementSibling;
            let isCollapsed = contentNode.getAttribute("data-collapsed") === "true";

            changeAllExpandIcons(accordion);
            hideAccordionContents(accordion, transitionDuration);
            // hideAccordionContents() closes the other panels but reported the state
            // on the panels, not on their buttons; keep screen readers in step.
            titleNodes.forEach(function (titleNode) {
                if (titleNode && titleNode !== clickedTab) {
                    titleNode.setAttribute("aria-expanded", "false");
                }
            });

            if (isCollapsed) {
                slideDown(contentNode, transitionDuration);
                contentNode.setAttribute("data-collapsed", "false");
                clickedTab.setAttribute("aria-expanded", "true");
                clickedTab.parentElement.classList.remove(hide);
                swapAccordionImage(clickedTab);
                scrollTitleIntoViewIfTall(clickedTab, contentNode);
            } else {
                slideUp(contentNode, transitionDuration);
                contentNode.setAttribute("data-collapsed", "true");
                clickedTab.setAttribute("aria-expanded", "false");
                changeIcon(clickedTab);
                clickedTab.parentElement.classList.add(hide);
            }
            //Change tab icon
            changeIcon(clickedTab);
        }
    }
});


const hideAccordionContents = (accordion, transitionDuration) => {
    let contentNodes = [];
    Array.from(accordion.children).forEach(function (item) {
        contentNodes = item.querySelectorAll(".eb-accordion-content-wrapper");
    });

    for (let i = 0;i < contentNodes.length;i++) {
        if (contentNodes[i].getAttribute("data-collapsed") === 'false') {
            slideUp(contentNodes[i], transitionDuration);
            contentNodes[i].setAttribute("data-collapsed", true);
            contentNodes[i].setAttribute("aria-expanded", "false");
        }
    }
}

/**
 * One owned slide timer per element.
 *
 * slideUp() and slideDown() finish asynchronously: each schedules a setTimeout that
 * applies the final state after `duration` ms -- slideUp's sets `display: none`.
 * That timer belonged to nobody and was never cancelled, so a slide that started
 * while an earlier slide on the same element was still pending got silently undone
 * when the stale timer fired.
 *
 * The initialisation loop calls slideUp() on every collapsed panel at load, so a
 * click inside that window (up to the block's Toggle Speed, which is configurable up
 * to 5s) ran slideDown() and set data-collapsed="false", and then the leftover init
 * timer forced `display: none`. The panel was left desynced -- flagged open, rendered
 * closed. onToggleTabClick()/onAccordionTabClick() branch on data-collapsed alone, so
 * from then on every click took the close branch and the panel refused to open.
 *
 * Owning the timer on the element and clearing it before each new slide keeps the two
 * in step for any panel, for both accordion types, and also covers rapid repeat clicks
 * during an in-flight animation.
 */
/**
 * Smooth-scrolls to the top of the page and then calls back. Written out rather
 * than handed to scrollTo({behavior:"smooth"}) because the caller has to open the
 * clicked panel once the page has settled, and there is no cross-browser event
 * for the end of a native smooth scroll.
 */
const scrollToPageTop = (callback, duration = 300) => {
    const start = window.pageYOffset;
    if (start === 0) {
        if (typeof callback === "function") callback();
        return;
    }

    let startTime = null;
    const step = (now) => {
        if (startTime === null) startTime = now;
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // easeInOutQuad
        const eased =
            progress < 0.5
                ? 2 * progress * progress
                : 1 - Math.pow(-2 * progress + 2, 2) / 2;
        window.scrollTo(0, start * (1 - eased));
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else if (typeof callback === "function") {
            callback();
        }
    };
    window.requestAnimationFrame(step);
};

const EB_SLIDE_TIMER = "__ebSlideTimer";

const cancelPendingSlide = (target) => {
    if (target[EB_SLIDE_TIMER]) {
        window.clearTimeout(target[EB_SLIDE_TIMER]);
        target[EB_SLIDE_TIMER] = null;
    }
};

/* SLIDE UP */
const slideUp = (target, duration = 500) => {

    cancelPendingSlide(target);
    target.style.transitionProperty = 'height, margin, padding';
    target.style.transitionDuration = duration + 'ms';
    target.style.boxSizing = 'border-box';
    target.style.height = target.offsetHeight + 'px';
    target.offsetHeight;
    target.style.overflow = 'hidden';
    target.style.height = 0;
    target.style.paddingTop = 0;
    target.style.paddingBottom = 0;
    target.style.marginTop = 0;
    target.style.marginBottom = 0;
    target[EB_SLIDE_TIMER] = window.setTimeout(() => {
        target[EB_SLIDE_TIMER] = null;
        target.style.display = 'none';
        target.style.removeProperty('height');
        target.style.removeProperty('padding-top');
        target.style.removeProperty('padding-bottom');
        target.style.removeProperty('margin-top');
        target.style.removeProperty('margin-bottom');
        target.style.removeProperty('overflow');
        target.style.removeProperty('transition-duration');
        target.style.removeProperty('transition-property');
        //alert("!");
    }, duration);
}

/* SLIDE DOWN */
const slideDown = (target, duration = 500) => {

    cancelPendingSlide(target);

    target.style.removeProperty('display');
    let display = window.getComputedStyle(target).display;
    if (display === 'none') display = 'block';
    target.style.display = display;
    let height = target.offsetHeight;
    target.style.overflow = 'hidden';
    target.style.height = 0;
    target.style.paddingTop = 0;
    target.style.paddingBottom = 0;
    target.style.marginTop = 0;
    target.style.marginBottom = 0;
    target.offsetHeight;
    target.style.boxSizing = 'border-box';
    target.style.transitionProperty = "height, margin, padding";
    target.style.transitionDuration = duration + 'ms';
    target.style.height = height + 'px';
    target.style.removeProperty('padding-top');
    target.style.removeProperty('padding-bottom');
    target.style.removeProperty('margin-top');
    target.style.removeProperty('margin-bottom');
    target[EB_SLIDE_TIMER] = window.setTimeout(() => {
        target[EB_SLIDE_TIMER] = null;
        target.style.removeProperty('height');
        target.style.removeProperty('overflow');
        target.style.removeProperty('transition-duration');
        target.style.removeProperty('transition-property');
    }, duration);
}

/* TOOGLE */
const slideToggle = (target, duration = 500) => {
    if (window.getComputedStyle(target).display === 'none') {
        return slideDown(target, duration);
    } else {
        return slideUp(target, duration);
    }
}
