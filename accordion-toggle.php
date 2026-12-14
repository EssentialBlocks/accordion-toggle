<?php

/**
 * Plugin Name:     Accordion Toggle
 * Plugin URI:         https://essential-blocks.com
 * Description:     Display Your FAQs & Improve User Experience with Accordion/Toggle block.
 * Version:         1.3.3
 * Author:          WPDeveloper
 * Author URI:         https://wpdeveloper.net
 * License:         GPL-3.0-or-later
 * License URI:     https://www.gnu.org/licenses/gpl-3.0.html
 * Text Domain:     accordion-toggle
 * Requires at least: 5.6
 * Requires PHP:    7.2
 * Tested up to:    7.1
 *
 * @package         accordion-toggle
 */

/**
 * Registers all block assets so that they can be enqueued through the block editor
 * in the corresponding context.
 *
 * @see https://developer.wordpress.org/block-editor/tutorials/block-tutorial/applying-styles-with-stylesheets/
 */

// Exit if accessed directly.
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

define( 'ACCORDION_BLOCK_VERSION', "1.3.3" );
define( 'ACCORDION_BLOCK_ADMIN_URL', plugin_dir_url( __FILE__ ) );
define( 'ACCORDION_BLOCK_ADMIN_PATH', dirname( __FILE__ ) );

class EBAccordionToggle {

    protected static $_instance = null;

    public static function get_instance() {
        if ( is_null( self::$_instance ) ) {
            self::$_instance = new self();
        }
        return self::$_instance;
    }

    private function __construct() {

        // enqueue script and
        add_action( 'enqueue_block_editor_assets', [$this, 'enqueue_block_assets'], 100 );
        add_action( 'enqueue_block_editor_assets', [$this, 'frontend_backend_assets'], 100 );
        add_action( 'enqueue_block_editor_assets', [$this, 'block_icon_selected_style'] );
        add_action( 'wp_enqueue_scripts', [$this, 'frontend_backend_assets'], 100 );
        add_action( 'enqueue_block_assets', [$this, 'block_canvas_assets'] );
        // Before wp_print_footer_scripts (wp_footer, priority 20).
        add_action( 'wp_footer', [$this, 'avoid_double_accordion_script'], 19 );

        // Load All Block Files
        $this->load_block_dependencies();
    }

    public function enqueue_block_assets() {
        global $pagenow;
        /**
         * Scripts
         */
        $controls_dependencies = Accordion_Helper::get_asset_file( '/dist/modules.asset.php' );
        wp_register_script(
            "eb-accordion-toggle-controls-util",
            ACCORDION_BLOCK_ADMIN_URL . '/dist/modules.js',
            $controls_dependencies['dependencies'],
            $controls_dependencies['version'],
            true
        );

        /**
         * `AccordionToggleLocalize`, not `EssentialBlocksLocalize`.
         *
         * `wp_localize_script()` emits a plain global `var`. Every Essential Blocks
         * plugin emitted the same name, so whichever printed last replaced everyone
         * else's object -- including Essential Blocks core's, which lost its nonce and
         * most of its keys when this plugin printed after it. The build maps the
         * controls bundle's free `EssentialBlocksLocalize` / `eb_conditional_localize`
         * references onto these names (config/localize.js), so dist/modules.js reads
         * only this object.
         */
        wp_localize_script( 'eb-accordion-toggle-controls-util', 'AccordionToggleLocalize', [
            'eb_wp_version' => (float) get_bloginfo( 'version' ),
            // Lossless version for new code: (float) '6.10' is 6.1.
            'eb_wp_version_string' => get_bloginfo( 'version' ),
            // supportPanel builds image paths off this; an own-plugin URL beats `undefined`.
            'eb_plugins_url' => ACCORDION_BLOCK_ADMIN_URL,
            'rest_rootURL'  => get_rest_url(),
            // helpers/apiFetch.js fetches this. No admin_nonce: this plugin answers no
            // Essential Blocks AJAX action, so such a call should fail closed.
            'ajax_url'      => admin_url( 'admin-ajax.php' ),
            'fontAwesome'   => "true",
            // typography-control-v2 hides the Google font list only on the string "false".
            'googleFont'    => "true",
            'is_pro_active' => "false",
            /**
             * StyleComponent builds the editor preview's media queries from this.
             * Without it the editor emitted `@media all and (max-width: undefinedpx)`
             * and silently discarded every tablet/mobile rule, so responsive settings
             * showed no effect in the editor while working on the front end.
             */
            'responsiveBreakpoints' => Accordion_Helper::get_responsive_breakpoints(),
            // ebConditionalRegisterBlockType() destructures `all_blocks`, supportPanel
            // indexes `all_blocks_default`; both must be objects, never undefined.
            'all_blocks'         => (object) [],
            'all_blocks_default' => (object) [],
        ] );

        if ( $pagenow == 'post-new.php' || $pagenow == 'post.php' ) {
            wp_localize_script( 'eb-accordion-toggle-controls-util', 'AccordionToggleConditionalLocalize', [
                'editor_type' => 'edit-post'
            ] );
        } else if ( $pagenow == 'site-editor.php' || $pagenow == 'themes.php' ) {
            wp_localize_script( 'eb-accordion-toggle-controls-util', 'AccordionToggleConditionalLocalize', [
                'editor_type' => 'edit-site'
            ] );
        }

        wp_enqueue_style(
            'accordion-toggle-editor-css',
            ACCORDION_BLOCK_ADMIN_URL . '/dist/modules.css',
            [
								'essential-blocks-fontawesome',
								'essential-blocks-iconpicker-css'
            ],
            ACCORDION_BLOCK_VERSION,
            'all'
        );

        $script_asset     = Accordion_Helper::get_asset_file( '/dist/index.asset.php' );
        $all_dependencies = array_merge( $script_asset['dependencies'], [
            'wp-blocks',
            'wp-i18n',
            'wp-element',
            'wp-block-editor',
            'eb-accordion-toggle-controls-util',
            'essential-blocks-eb-animation'
        ] );

        wp_enqueue_script(
            'eb-accordion-toggle-editor',
            ACCORDION_BLOCK_ADMIN_URL . 'dist/index.js',
            $all_dependencies,
            ACCORDION_BLOCK_VERSION,
            true
        );
    }

    /**
     * Block icons are filled #6C3BFF, which almost disappears on the highlighted row of
     * the "/" inserter, a selected List View row and the drag chip. Recolour them there,
     * as Essential Blocks does. The handle is shared, so the stylesheet prints once when
     * several of these plugins are active.
     */
    public function block_icon_selected_style() {
        wp_enqueue_style(
            'eb-block-icon-selected',
            ACCORDION_BLOCK_ADMIN_URL . 'assets/css/block-icon-selected.css',
            [],
            ACCORDION_BLOCK_VERSION
        );
    }

    /**
     * Assets for the block editor canvas.
     *
     * Since WP 6.3 the post editor renders block content inside an iframe.
     * `_wp_get_iframed_editor_assets()` (wp-includes/block-editor.php) builds that
     * iframe's stylesheet list by replaying the `enqueue_block_assets` action only —
     * anything enqueued on `enqueue_block_editor_assets` stays in the outer admin
     * document and never reaches the canvas.
     *
     * EBDisplayIcon renders the dashicon set as <span class="dashicons dashicons-x">,
     * which needs core's `dashicons` stylesheet for the @font-face and the :before
     * glyph. wp-admin loads dashicons for the outer document as part of the
     * concatenated load-styles.php admin bundle, which the canvas does not inherit,
     * so a selected dashicon rendered as a 0x0 span with no glyph. Font Awesome was
     * unaffected because it is a plugin stylesheet that does reach the canvas.
     *
     * The front end enqueues dashicons from the accordion block's render_callback in
     * blocks/accordion.php, so it is only needed here for the editor.
     */
    public function block_canvas_assets() {
        if ( ! is_admin() ) {
            return;
        }

        wp_enqueue_style( 'dashicons' );

        /**
         * dist/style.css carries `display:flex` for .eb-accordion-title-content-wrap,
         * the row that holds the title prefix, the title and the suffix. It was
         * registered below but never enqueued anywhere, so the row fell back to
         * `display:block` and every flex property generated for it — justify-content
         * from "Title Align", gap from "Prefix Suffix Spacing", and the
         * flex-direction / align-items from "Prefix & Title Layout" — had no effect.
         *
         * Passing $src here as well makes this independent of hook order: the canvas
         * pass runs before frontend_backend_assets() has registered the handle, and
         * wp_enqueue_style() ignores $src when the handle already exists.
         */
        wp_enqueue_style(
            'eb-accordion-toggle-frontend-style',
            ACCORDION_BLOCK_ADMIN_URL . 'dist/style.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );

        /**
         * Icon fonts for the canvas.
         *
         * These two are declared as dependencies of `accordion-toggle-editor-css`
         * (dist/modules.css) further up, which is enough for the outer admin document.
         * The iframed canvas resolves its own asset list from this hook, and a
         * dependency of a handle that was never enqueued in this pass is not pulled
         * in, so Font Awesome never reached the canvas: the accordion's dropdown
         * arrow, `<i class="fas fa-angle-right eb-accordion-icon">`, fell back to the
         * theme font with `::before { content: none }` and collapsed to zero height.
         *
         * Enqueued with $src for the same reason as the stylesheet above -- this pass
         * runs before frontend_backend_assets() has registered the handles, and
         * wp_enqueue_style() ignores $src for a handle that already exists.
         */
        wp_enqueue_style(
            'essential-blocks-fontawesome',
            ACCORDION_BLOCK_ADMIN_URL . 'assets/css/fontawesome/css/all.min.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );

        wp_enqueue_style(
            'essential-blocks-iconpicker-css',
            ACCORDION_BLOCK_ADMIN_URL . 'dist/style-modules.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );

        /**
         * Animation keyframes for the canvas.
         *
         * frontend_backend_assets() enqueues animate.min.css on
         * `enqueue_block_editor_assets`, so it only reached the outer admin document.
         * eb-animation-load.js swaps `eb___*` to `eb__*` on the blocks inside the
         * canvas, and without these rules there the swapped classes had no
         * animation-name, so picking an animation in the inspector showed nothing.
         *
         * Enqueued with $src for the same reason as the stylesheets above.
         */
        wp_enqueue_style(
            'essential-blocks-animation',
            ACCORDION_BLOCK_ADMIN_URL . 'assets/css/animate.min.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );
    }

    public function frontend_backend_assets() {
        /**
         * Enqueue resources for Animation ||Start||
         */
				wp_register_script(
            'essential-blocks-controls-frontend',
            ACCORDION_BLOCK_ADMIN_URL . 'dist/frontend.js',
            [],
            ACCORDION_BLOCK_VERSION,
            true
        );
        //Animate JS
        wp_enqueue_script(
            'essential-blocks-eb-animation',
            ACCORDION_BLOCK_ADMIN_URL . 'assets/js/eb-animation-load.js',
            [],
            ACCORDION_BLOCK_VERSION,
            true
        );

        //Animate CSS
        wp_enqueue_style(
            'essential-blocks-animation',
            ACCORDION_BLOCK_ADMIN_URL . 'assets/css/animate.min.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );
        /**
         * Enqueue resources for Animation ||End||
         */

        //Blocks Common Style from Dist
        wp_register_style(
            'eb-accordion-toggle-frontend-style',
            ACCORDION_BLOCK_ADMIN_URL . 'dist/style.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );

        wp_register_style(
            'essential-blocks-fontawesome',
            ACCORDION_BLOCK_ADMIN_URL . 'assets/css/fontawesome/css/all.min.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );

        wp_register_style(
            'fontpicker-default-theme',
            ACCORDION_BLOCK_ADMIN_URL . 'assets/css/fonticonpicker.base-theme.react.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );

        wp_register_style(
            'fontpicker-material-theme',
            ACCORDION_BLOCK_ADMIN_URL . 'assets/css/fonticonpicker.material-theme.react.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );

				wp_register_style(
					'essential-blocks-iconpicker-css',
					ACCORDION_BLOCK_ADMIN_URL . 'dist/style-modules.css',
					[],
          ACCORDION_BLOCK_VERSION,
          'all'
				);

        wp_register_style(
            'essential-blocks-hover-css',
            ACCORDION_BLOCK_ADMIN_URL . 'assets/css/hover-min.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );

        wp_register_style(
            'hover-effects-style',
            ACCORDION_BLOCK_ADMIN_URL . 'assets/css/hover-effects.css',
            [],
            ACCORDION_BLOCK_VERSION,
            'all'
        );
    }

    /**
     * Warn an administrator when the style-handler submodule is absent.
     *
     * Runs on `admin_notices`, so the translation calls happen well after
     * `init` (loading them earlier triggers a _doing_it_wrong notice on WP 6.7+).
     */
    public function style_handler_missing_notice() {
        if ( ! current_user_can( 'activate_plugins' ) ) {
            return;
        }

        printf(
            '<div class="notice notice-error"><p><strong>%s</strong> %s</p><p><code>git submodule update --init --recursive</code></p></div>',
            esc_html__( 'Accordion Toggle:', 'accordion-toggle' ),
            esc_html__( 'the bundled style-handler library is missing, so block styles will not be generated and the front end will render unstyled. If this is a development checkout, initialise the git submodules:', 'accordion-toggle' )
        );
    }

    private function load_block_dependencies() {
        require_once ACCORDION_BLOCK_ADMIN_PATH . '/includes/font-loader.php';

        // `lib/style-handler` is a git submodule; guard so an uninitialised
        // submodule degrades instead of fataling the whole site.
        //
        // It is NOT optional: it turns each block's `blockMeta` attribute into
        // the generated stylesheet under uploads/eb-style/. Without it the
        // editor still looks right (it computes styles in JS) but the front end
        // renders completely unstyled. Surface a notice rather than failing
        // silently — a silent skip here is very hard to diagnose.
        $style_handler = ACCORDION_BLOCK_ADMIN_PATH . '/lib/style-handler/style-handler.php';
        if ( file_exists( $style_handler ) ) {
            require_once $style_handler;
        } else {
            add_action( 'admin_notices', [$this, 'style_handler_missing_notice'] );
        }

        require_once ACCORDION_BLOCK_ADMIN_PATH . '/includes/helpers.php';
        require_once ACCORDION_BLOCK_ADMIN_PATH . '/includes/class-faq-schema.php';
        require_once ACCORDION_BLOCK_ADMIN_PATH . '/blocks/accordion.php';
        require_once ACCORDION_BLOCK_ADMIN_PATH . '/blocks/accordion-item.php';
    }

    /**
     * One accordion script per page.
     *
     * Both plugins' front-end scripts initialise every `.eb-accordion-container` on
     * the page (the markup is shared), so on a page holding both an Accordion Toggle
     * block and an Essential Blocks accordion, loading both would bind every item
     * twice and each click would open and immediately close it. Essential Blocks'
     * script handles this plugin's markup as well, so in that case this plugin's
     * copy is dropped. Pages with only one plugin's accordions are unaffected.
     */
    public function avoid_double_accordion_script() {
        if ( ! wp_script_is( 'accordion-toggle-frontend', 'enqueued' ) ) {
            return;
        }
        if ( ! wp_script_is( 'essential-blocks-accordion-frontend', 'enqueued' ) ) {
            return;
        }
        wp_dequeue_script( 'accordion-toggle-frontend' );
    }
}
EBAccordionToggle::get_instance();

/**
 * Let Essential Blocks' animation assets win on the front end when it is active.
 *
 * Both plugins register these handles and the first registration wins. This
 * plugin's loader doesn't set `window.ebAnimationLoaded`, so Essential Blocks'
 * failsafe would reveal every animated block without playing it. Essential Blocks
 * registers its own at priority 20 and handles the same `.eb___animated` classes.
 */
function accordion_toggle_use_essential_blocks_animation() {
    if ( defined( 'ESSENTIAL_BLOCKS_VERSION' ) ) {
        wp_deregister_script( 'essential-blocks-eb-animation' );
        wp_deregister_style( 'essential-blocks-animation' );
    }
}
add_action( 'wp_enqueue_scripts', 'accordion_toggle_use_essential_blocks_animation', 19 );
