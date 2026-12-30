/**
 * WordPress dependencies
 */
import { InnerBlocks } from "@wordpress/block-editor";
const { BlockProps } = window.EBAccordionControls;
const Save = ({ attributes }) => {
    const {
        blockId,
        classHook,
        accordionType,
        displayIcon,
        tabIcon,
        expandedIcon,
        transitionDuration,
        designVersion
    } = attributes;

    // Empty for every type but "image", so accordion and toggle blocks keep
    // byte-identical markup.
    const accordionTypeClass =
        accordionType === "image" ? " eb-accordion-type-image" : "";

    return (
        <BlockProps.Save
            attributes={attributes}
        >
            <div className={`eb-parent-wrapper eb-parent-${blockId} ${classHook}`}>
                <div
                    className={`eb-accordion-container ${blockId}${accordionTypeClass}`}
                    data-accordion-type={accordionType || "toggle"}
                    data-tab-icon={displayIcon ? tabIcon : ""}
                    data-expanded-icon={displayIcon ? expandedIcon : ""}
                    data-transition-duration={transitionDuration ? Number(transitionDuration) * 1000 : 500}
                    // Only written for blocks on the 1.3.1 design (see `designVersion`), so
                    // blocks saved by earlier versions keep byte-identical markup.
                    {...(designVersion ? { "data-design-version": designVersion } : {})}
                >
                    <div className="eb-accordion-inner">
                        <InnerBlocks.Content />
                    </div>
                    {/* The image itself is injected by frontend.js from the open
                        item's data-image-url: save() cannot read inner block
                        attributes, and an empty src would make the browser
                        re-request the page. */}
                    {accordionType === "image" && (
                        <div className="eb-accordion-image-container"></div>
                    )}
                </div>
            </div>
        </BlockProps.Save>
    );
};

export default Save;
