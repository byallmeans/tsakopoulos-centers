<?php
/**
 * Plugin Name: Centers Content
 * Description: Content model, site API and build trigger for the Tsakopoulos shopping center sites. WordPress is the editor only; the public sites are static.
 * Version: 0.1.0
 * Author: By All Means
 * Requires PHP: 8.1
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const CENTERS_DAYS = array(
	'mon' => 'Monday',
	'tue' => 'Tuesday',
	'wed' => 'Wednesday',
	'thu' => 'Thursday',
	'fri' => 'Friday',
	'sat' => 'Saturday',
	'sun' => 'Sunday',
);

/** Local Multisite saves must not trigger live builds. */
function centers_local_multisite() {
	return is_multisite() && 'local' === wp_get_environment_type();
}

/** The network's main site is an admin hub when it is not assigned to a center. */
function centers_has_network_hub() {
	return is_multisite() && ! get_blog_option( get_main_site_id(), 'centers_center_slug' );
}

add_action(
	'admin_bar_menu',
	function ( $bar ) {
		if ( centers_has_network_hub() ) {
			$bar->remove_node( 'blog-' . get_main_site_id() );
		}
	},
	999
);

// Limit the My Sites screen to center dashboards; Network Admin stays accessible.
add_filter(
	'get_blogs_of_user',
	function ( $blogs ) {
		global $pagenow;
		if ( is_admin() && 'my-sites.php' === $pagenow && centers_has_network_hub() && count( $blogs ) > 1 ) {
			unset( $blogs[ get_main_site_id() ] );
		}
		return $blogs;
	}
);

/**
 * Field definitions per post type. Each field is stored as post meta and shown in a meta box.
 * type: text | url | media | textarea | number | center | hours | map_id
 */
function centers_fields() {
	$hours = array( 'hours' => array( 'label' => 'Hours', 'type' => 'hours' ) );
	$fields = array(
		'center'      => array_merge(
			array(
				'headline'       => array( 'label' => 'Home page headline (H1)', 'type' => 'text', 'help' => 'Include the center name. Example: Greenhaven Plaza, your neighborhood shopping center' ),
				'intro'          => array( 'label' => 'Short description', 'type' => 'textarea', 'help' => 'One or two sentences. Used under the headline, in the footer and as the home page meta description.' ),
				'street'         => array( 'label' => 'Street address', 'type' => 'text' ),
				'city'           => array( 'label' => 'City', 'type' => 'text' ),
				'region'         => array( 'label' => 'State', 'type' => 'text' ),
				'postal'         => array( 'label' => 'ZIP', 'type' => 'text' ),
				'neighborhood'   => array( 'label' => 'Neighborhood', 'type' => 'text', 'help' => 'How locals name the area, e.g. Pocket–Greenhaven' ),
				'phone'          => array( 'label' => 'Phone', 'type' => 'text' ),
				'latitude'       => array( 'label' => 'Latitude', 'type' => 'text' ),
				'longitude'      => array( 'label' => 'Longitude', 'type' => 'text' ),
				'hours_note'     => array( 'label' => 'Hours note', 'type' => 'text', 'help' => 'e.g. Individual store hours vary' ),
				'leasing_url'    => array( 'label' => 'Leasing link (broker page)', 'type' => 'url' ),
				'site_url'       => array( 'label' => 'Public site address', 'type' => 'url', 'help' => 'e.g. https://greenhavenplaza.com' ),
				'hero_video_url' => array( 'label' => 'Hero video (MP4 URL)', 'type' => 'url' ),
			),
			$hours
		),
		'tenant'      => array_merge(
			array(
				'center'        => array( 'label' => 'Center', 'type' => 'center' ),
				'number'        => array( 'label' => 'Directory number', 'type' => 'number', 'help' => 'The number shown on the site plan' ),
				'map_id'        => array( 'label' => 'Location on map', 'type' => 'map_id' ),
				'suite'         => array( 'label' => 'Suite', 'type' => 'text' ),
				'street'        => array( 'label' => 'Street address', 'type' => 'text', 'help' => 'Leave empty to use the center’s address' ),
				'phone'         => array( 'label' => 'Phone', 'type' => 'text' ),
				'website'       => array( 'label' => 'Website', 'type' => 'url' ),
				'logo_url'      => array( 'label' => 'Logo', 'type' => 'media', 'help' => 'Choose or upload an image. Save the tenant to apply changes. Greenhaven tenants may show an included logo when this field is empty.' ),
				'location_note' => array( 'label' => 'Where to find it', 'type' => 'textarea', 'help' => 'e.g. North side of the plaza, next to Dollar Tree' ),
				'schema_type'   => array( 'label' => 'Business type (schema.org)', 'type' => 'text', 'help' => 'e.g. HardwareStore, Restaurant, Pharmacy. Leave empty for Store.' ),
				'featured'      => array( 'label' => 'Show in home page logo strip (1 = yes)', 'type' => 'number' ),
			),
			$hours
		),
		'center_page' => array(
			'center'          => array( 'label' => 'Center', 'type' => 'center' ),
			'seo_title'       => array( 'label' => 'SEO title', 'type' => 'text' ),
			'seo_description' => array( 'label' => 'SEO description', 'type' => 'textarea' ),
		),
	);
	// In a configured Multisite dashboard, the site itself identifies the center.
	if ( is_multisite() && get_option( 'centers_center_slug' ) ) {
		unset( $fields['tenant']['center'], $fields['center_page']['center'] );
	}
	return $fields;
}

/* ---------------------------------------------------------------------------
 * Content types
 * ------------------------------------------------------------------------- */

add_action( 'init', 'centers_register_types' );
function centers_register_types() {
	register_post_type(
		'center',
		array(
			'label'        => 'Center Details',
			'labels'       => array( 'singular_name' => 'Center Details', 'add_new_item' => 'Add Center Details', 'edit_item' => 'Edit Center Details' ),
			'public'       => false,
			'show_ui'      => true,
			'show_in_rest' => true,
			'menu_icon'    => 'dashicons-store',
			'supports'     => array( 'title', 'thumbnail', 'revisions' ),
		)
	);
	$center_slug = is_multisite() ? get_option( 'centers_center_slug' ) : '';
	if ( $center_slug && get_posts( array( 'post_type' => 'center', 'name' => $center_slug, 'post_status' => 'any', 'numberposts' => 1, 'fields' => 'ids' ) ) ) {
		get_post_type_object( 'center' )->cap->create_posts = 'do_not_allow';
	}
	register_post_type(
		'tenant',
		array(
			'label'        => 'Tenants',
			'labels'       => array( 'singular_name' => 'Tenant', 'add_new_item' => 'Add tenant' ),
			'public'       => false,
			'show_ui'      => true,
			'show_in_rest' => true,
			'menu_icon'    => 'dashicons-cart',
			'supports'     => array( 'title', 'editor', 'thumbnail', 'revisions' ),
		)
	);
	register_post_type(
		'center_page',
		array(
			'label'        => 'Center Pages',
			'labels'       => array( 'singular_name' => 'Center page', 'add_new_item' => 'Add page' ),
			'public'       => false,
			'show_ui'      => true,
			'show_in_rest' => true,
			'menu_icon'    => 'dashicons-media-document',
			'supports'     => array( 'title', 'editor', 'page-attributes', 'revisions' ),
		)
	);
	register_taxonomy(
		'tenant_category',
		'tenant',
		array(
			'label'             => 'Categories',
			'public'            => false,
			'show_ui'           => true,
			'show_in_rest'      => true,
			'show_admin_column' => true,
			'hierarchical'      => true,
		)
	);

	foreach ( centers_fields() as $type => $fields ) {
		foreach ( $fields as $key => $field ) {
			$keys = 'hours' === $field['type'] ? array_map( fn( $d ) => "hours_$d", array_keys( CENTERS_DAYS ) ) : array( $key );
			foreach ( $keys as $meta_key ) {
				register_post_meta(
					$type,
					$meta_key,
					array(
						'type'          => 'string',
						'single'        => true,
						'show_in_rest'  => true,
						'auth_callback' => fn() => current_user_can( 'edit_posts' ),
					)
				);
			}
		}
	}
}

/* ---------------------------------------------------------------------------
 * Editing screens
 * ------------------------------------------------------------------------- */

// Category names and images are used by the home page cards.
function centers_category_card_field( $term = null ) {
	$id = $term instanceof WP_Term ? absint( get_term_meta( $term->term_id, 'centers_card_image_id', true ) ) : 0;
	$slug = $term instanceof WP_Term ? $term->slug : '';
	$defaults = array( 'dining', 'grocery-essentials', 'health-personal-care', 'services', 'shops' );
	$default_url = in_array( $slug, $defaults, true ) ? plugins_url( 'admin/category-images/' . $slug . '.jpg', __FILE__ ) : '';
	$custom_url = $id ? wp_get_attachment_image_url( $id, 'medium' ) : '';
	$url = $custom_url ?: $default_url;
	wp_nonce_field( 'centers_category_card', 'centers_category_card_nonce' );
	printf( '<div data-category-card-picker data-default-image="%s">', esc_url( $default_url ) );
	printf( '<input type="hidden" name="centers_card_image_id" value="%d" data-card-image-id>', $id );
	printf( '<p><img data-card-image-preview src="%s" alt="Current home page card image" style="max-width:240px;height:auto" %s></p>', esc_url( $url ), $url ? '' : 'hidden' );
	printf( '<p class="description" data-card-image-status %s>%s</p>', $url ? '' : 'hidden', $custom_url ? 'Custom image' : 'Default image' );
	echo '<button type="button" class="button" data-card-image-select>Choose or upload image</button> <button type="button" class="button" data-card-image-clear>Clear image</button>';
	echo '<p class="description">Used as the background for this category on the home page. Clearing it restores the default image, if available.</p></div>';
}
add_action( 'tenant_category_add_form_fields', function () {
	echo '<div class="form-field"><label>Home page card image</label>';
	centers_category_card_field();
	echo '</div>';
} );
add_action( 'tenant_category_edit_form_fields', function ( $term ) {
	echo '<tr class="form-field"><th scope="row">Home page card image</th><td>';
	centers_category_card_field( $term );
	echo '</td></tr>';
} );
function centers_save_category_card( $term_id ) {
	if ( ! isset( $_POST['centers_category_card_nonce'], $_POST['centers_card_image_id'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['centers_category_card_nonce'] ) ), 'centers_category_card' ) || ! current_user_can( 'edit_term', $term_id ) ) {
		return;
	}
	$id = absint( $_POST['centers_card_image_id'] );
	if ( $id && wp_attachment_is_image( $id ) ) {
		update_term_meta( $term_id, 'centers_card_image_id', $id );
	} elseif ( ! $id ) {
		delete_term_meta( $term_id, 'centers_card_image_id' );
	}
}
add_action( 'created_tenant_category', 'centers_save_category_card' );
add_action( 'edited_tenant_category', 'centers_save_category_card' );
add_action( 'admin_enqueue_scripts', function ( $hook ) {
	$screen = get_current_screen();
	if ( ! in_array( $hook, array( 'edit-tags.php', 'term.php' ), true ) || ! $screen || 'tenant_category' !== $screen->taxonomy ) {
		return;
	}
	wp_enqueue_media();
	wp_enqueue_script( 'centers-category-card', plugins_url( 'admin/category-card.js', __FILE__ ), array( 'jquery' ), filemtime( __DIR__ . '/admin/category-card.js' ), true );
} );

// A configured center site has one details record, so open it directly.
add_action(
	'admin_init',
	function () {
		global $pagenow;
		$slug = is_multisite() ? get_option( 'centers_center_slug' ) : '';
		if ( ! $slug || 'edit.php' !== $pagenow || ( $_GET['post_type'] ?? '' ) !== 'center' ) {
			return;
		}
		$centers = get_posts( array( 'post_type' => 'center', 'name' => $slug, 'post_status' => 'any', 'numberposts' => 1 ) );
		if ( $centers && current_user_can( 'edit_post', $centers[0]->ID ) ) {
			wp_safe_redirect( get_edit_post_link( $centers[0]->ID, 'raw' ) );
			exit;
		}
	}
);

add_action( 'add_meta_boxes', 'centers_add_meta_boxes' );
function centers_add_meta_boxes() {
	foreach ( array_keys( centers_fields() ) as $type ) {
		add_meta_box( 'centers_fields', 'Details', 'centers_render_meta_box', $type, 'normal', 'high' );
	}
}

// The classic editor keeps the meta box and the content field on one simple screen.
add_filter( 'use_block_editor_for_post_type', fn( $use, $type ) => in_array( $type, array( 'center', 'tenant', 'center_page' ), true ) ? false : $use, 10, 2 );

add_action(
	'admin_enqueue_scripts',
	function ( $hook ) {
		$screen = get_current_screen();
		if ( ! in_array( $hook, array( 'post.php', 'post-new.php' ), true ) || ! $screen || 'tenant' !== $screen->post_type ) {
			return;
		}
		$asset_dir = __DIR__ . '/admin/';
		wp_enqueue_media();
		wp_enqueue_script( 'centers-logo-picker', plugins_url( 'admin/logo-picker.js', __FILE__ ), array(), filemtime( $asset_dir . 'logo-picker.js' ), true );
		if ( 'greenhaven' !== get_option( 'centers_center_slug' ) ) {
			return;
		}
		wp_enqueue_script( 'centers-map-picker', plugins_url( 'admin/map-picker.js', __FILE__ ), array(), filemtime( $asset_dir . 'map-picker.js' ), true );
		wp_enqueue_style( 'centers-map-picker', plugins_url( 'admin/map-picker.css', __FILE__ ), array(), filemtime( $asset_dir . 'map-picker.css' ) );
	}
);

function centers_render_meta_box( $post ) {
	wp_nonce_field( 'centers_save', 'centers_nonce' );
	$fields = centers_fields()[ $post->post_type ];
	$invalid_hours = get_transient( centers_hours_error_key( $post->ID ) );
	$invalid_hours = is_array( $invalid_hours ) ? $invalid_hours : array();
	$map_error = get_transient( centers_map_error_key( $post->ID ) );
	echo '<table class="form-table" role="presentation"><tbody>';
	foreach ( $fields as $key => $field ) {
		echo '<tr><th scope="row">';
		if ( 'map_id' === $field['type'] ) {
			echo esc_html( $field['label'] );
		} else {
			echo '<label for="centers_' . esc_attr( $key ) . '">' . esc_html( $field['label'] ) . '</label>';
		}
		echo '</th><td>';
		$value = get_post_meta( $post->ID, $key, true );
		switch ( $field['type'] ) {
			case 'media':
				printf( '<div data-logo-picker><input class="regular-text" type="url" id="centers_%1$s" name="centers[%1$s]" value="%2$s"> <button type="button" class="button" data-logo-select>Choose or upload logo</button> <button type="button" class="button" data-logo-clear>Clear</button><p><img data-logo-preview src="%2$s" alt="Logo preview" style="max-width:200px;max-height:120px;object-fit:contain" %3$s></p></div>', esc_attr( $key ), esc_url( $value ), $value ? '' : 'hidden' );
				break;
			case 'map_id':
				centers_render_map_picker( $post, $value, $map_error );
				break;
			case 'textarea':
				printf( '<textarea class="large-text" rows="3" id="centers_%1$s" name="centers[%1$s]">%2$s</textarea>', esc_attr( $key ), esc_textarea( $value ) );
				break;
			case 'center':
				$centers = get_posts( array( 'post_type' => 'center', 'numberposts' => -1, 'post_status' => 'any' ) );
				printf( '<select id="centers_%1$s" name="centers[%1$s]"><option value="">Choose a center</option>', esc_attr( $key ) );
				foreach ( $centers as $c ) {
					printf( '<option value="%1$s" %2$s>%3$s</option>', esc_attr( $c->post_name ), selected( $value, $c->post_name, false ), esc_html( $c->post_title ) );
				}
				echo '</select>';
				break;
			case 'hours':
				echo '<p class="description">24-hour times like <code>09:00-20:00</code>. Type <code>closed</code> for closed days. Leave a day empty if its hours are unknown.</p>';
				foreach ( CENTERS_DAYS as $d => $label ) {
					$invalid = array_key_exists( $d, $invalid_hours );
					$day_value = $invalid ? $invalid_hours[ $d ] : get_post_meta( $post->ID, "hours_$d", true );
					printf(
						'<p><label for="centers_hours_%2$s" style="display:inline-block;width:7em">%1$s</label><input id="centers_hours_%2$s" type="text" name="centers[hours_%2$s]" value="%3$s" placeholder="09:00-20:00" style="width:10em"%4$s>%5$s</p>',
						esc_html( $label ),
						esc_attr( $d ),
						esc_attr( $day_value ),
						$invalid ? ' aria-invalid="true" aria-describedby="centers_hours_error_' . esc_attr( $d ) . '"' : '',
						$invalid ? ' <span id="centers_hours_error_' . esc_attr( $d ) . '">Use 24-hour times like 09:00-20:00, or closed.</span>' : ''
					);
				}
				break;
			default:
				printf(
					'<input class="regular-text" type="%1$s" id="centers_%2$s" name="centers[%2$s]" value="%3$s">',
					'url' === $field['type'] ? 'url' : ( 'number' === $field['type'] ? 'number' : 'text' ),
					esc_attr( $key ),
					esc_attr( $value )
				);
		}
		if ( ! empty( $field['help'] ) ) {
			echo '<p class="description">' . esc_html( $field['help'] ) . '</p>';
		}
		echo '</td></tr>';
	}
	echo '</tbody></table>';
}

/** Show the same Greenhaven site plan used on the public directory. */
function centers_render_map_picker( $post, $value, $map_error ) {
	if ( 'greenhaven' !== get_option( 'centers_center_slug' ) ) {
		printf( '<input type="hidden" name="centers[map_id]" value="%s"><p>The map for this center is not available yet.</p>', esc_attr( $value ) );
		return;
	}
	$asset_dir = __DIR__ . '/admin/';
	$spaces = is_readable( $asset_dir . 'greenhaven-spaces.json' ) ? json_decode( file_get_contents( $asset_dir . 'greenhaven-spaces.json' ), true ) : null;
	$svg = is_readable( $asset_dir . 'greenhaven-map.svg' ) ? file_get_contents( $asset_dir . 'greenhaven-map.svg' ) : false;
	if ( ! is_array( $spaces ) || ! $svg ) {
		printf( '<input type="hidden" name="centers[map_id]" value="%s"><p>The map is temporarily unavailable. The saved location has been kept.</p>', esc_attr( $value ) );
		return;
	}
	$occupied = array();
	$others = get_posts( array(
		'post_type' => 'tenant',
		'post_status' => array( 'publish', 'future', 'draft', 'pending', 'private' ),
		'numberposts' => -1,
		'post__not_in' => array( $post->ID ),
	) );
	foreach ( $others as $other ) {
		$id = centers_greenhaven_map_id( $other, get_post_meta( $other->ID, 'map_id', true ) );
		if ( '' !== $id ) {
			$occupied[ $id ][] = $other->post_title;
		}
	}
	foreach ( $spaces as &$space ) {
		$space['occupants'] = $occupied[ $space['id'] ] ?? array();
	}
	unset( $space );
	$selected = centers_greenhaven_map_id( $post, $value );
	printf( '<div class="centers-map-picker" data-map-picker data-selected="%s" data-spaces="%s">', esc_attr( $selected ), esc_attr( wp_json_encode( $spaces ) ) );
	printf( '<input type="hidden" id="centers_map_id" name="centers[map_id]" value="%s">', esc_attr( $value ) );
	echo '<p>Choose the tenant’s space on the map. Select a space to see its suite and availability.</p>';
	if ( is_array( $map_error ) ) {
		printf( '<p class="centers-map-picker__error">That space is already assigned to %s. Choose another space or update that tenant first.</p>', esc_html( $map_error['tenant'] ) );
	}
	// This SVG is a bundled asset generated from the public site plan.
	echo '<div class="centers-map-picker__plan">' . $svg . '</div>';
	echo '<p class="centers-map-picker__status" data-map-message aria-live="polite">No location selected.</p>';
	echo '<button type="button" class="button" data-map-clear>Clear location</button>';
	echo '<noscript><p>JavaScript is required to select a location. The current location will be kept.</p></noscript></div>';
}

function centers_hours_error_key( $post_id ) {
	return 'centers_hours_errors_' . get_current_user_id() . '_' . $post_id;
}

function centers_map_error_key( $post_id ) {
	return 'centers_map_error_' . get_current_user_id() . '_' . $post_id;
}

/** Resolve the same legacy map IDs used by the Greenhaven site. */
function centers_greenhaven_map_id( $post, $value ) {
	$value = trim( (string) $value );
	if ( '__none__' === $value ) {
		return '';
	}
	if ( '' !== $value ) {
		return $value;
	}
	static $defaults = null;
	if ( null === $defaults ) {
		$defaults = json_decode( file_get_contents( __DIR__ . '/greenhaven-map-ids.json' ), true ) ?: array();
	}
	$slug = preg_replace( '/-greenhaven$/', '', $post->post_name );
	return $defaults[ $slug ] ?? '';
}

function centers_map_conflict( $post, $value ) {
	if ( 'tenant' !== $post->post_type || 'greenhaven' !== get_option( 'centers_center_slug' ) ) {
		return null;
	}
	$id = centers_greenhaven_map_id( $post, $value );
	if ( '' === $id ) {
		return null;
	}
	$others = get_posts( array(
		'post_type' => 'tenant',
		'post_status' => array( 'publish', 'future', 'draft', 'pending', 'private' ),
		'numberposts' => -1,
		'post__not_in' => array( $post->ID ),
	) );
	foreach ( $others as $other ) {
		if ( $id === centers_greenhaven_map_id( $other, get_post_meta( $other->ID, 'map_id', true ) ) ) {
			return $other;
		}
	}
	return null;
}

add_action(
	'admin_notices',
	function () {
		$post_id = isset( $_GET['post'] ) ? absint( $_GET['post'] ) : 0;
		if ( $post_id && current_user_can( 'edit_post', $post_id ) && get_transient( centers_hours_error_key( $post_id ) ) ) {
			echo '<div class="notice notice-error"><p>Some hours were not saved. Correct the highlighted days in Details and update again; their previous saved hours have been kept.</p></div>';
		}
		if ( $post_id && current_user_can( 'edit_post', $post_id ) && get_transient( centers_map_error_key( $post_id ) ) ) {
			echo '<div class="notice notice-error"><p>The map location was not saved because it is already assigned to another tenant. Select a different location in Details and update again.</p></div>';
		}
	}
);

add_action( 'save_post', 'centers_save_meta', 10, 2 );
function centers_save_meta( $post_id, $post ) {
	if ( ! isset( $_POST['centers_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['centers_nonce'] ), 'centers_save' ) ) {
		return;
	}
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
		return;
	}
	if ( ! current_user_can( 'edit_post', $post_id ) || empty( centers_fields()[ $post->post_type ] ) ) {
		return;
	}
	$input = isset( $_POST['centers'] ) ? wp_unslash( (array) $_POST['centers'] ) : array();
	$invalid_hours = array();
	$map_error = null;
	foreach ( centers_fields()[ $post->post_type ] as $key => $field ) {
		$keys = 'hours' === $field['type'] ? array_map( fn( $d ) => "hours_$d", array_keys( CENTERS_DAYS ) ) : array( $key );
		foreach ( $keys as $meta_key ) {
			$raw = $input[ $meta_key ] ?? '';
			$val = match ( $field['type'] ) {
				'url', 'media' => esc_url_raw( trim( $raw ) ),
				'textarea' => sanitize_textarea_field( $raw ),
				'hours'    => centers_clean_hours( $raw ),
				default    => sanitize_text_field( $raw ),
			};
			if ( 'map_id' === $field['type'] && ( $conflict = centers_map_conflict( $post, $val ) ) ) {
				$map_error = array( 'value' => $val, 'tenant' => $conflict->post_title );
				continue;
			}
			if ( 'hours' === $field['type'] && '' !== trim( (string) $raw ) && '' === $val ) {
				$invalid_hours[ substr( $meta_key, 6 ) ] = sanitize_text_field( $raw );
				continue;
			}
			update_post_meta( $post_id, $meta_key, $val );
		}
	}
	if ( $map_error ) {
		set_transient( centers_map_error_key( $post_id ), $map_error, HOUR_IN_SECONDS );
	} else {
		delete_transient( centers_map_error_key( $post_id ) );
	}
	if ( $invalid_hours ) {
		set_transient( centers_hours_error_key( $post_id ), $invalid_hours, HOUR_IN_SECONDS );
	} else {
		delete_transient( centers_hours_error_key( $post_id ) );
	}
	if ( is_multisite() && in_array( $post->post_type, array( 'tenant', 'center_page' ), true ) ) {
		$center = get_option( 'centers_center_slug' );
		if ( $center ) {
			update_post_meta( $post_id, 'center', sanitize_title( $center ) );
		}
	}
}

/** Normalizes "9:00 - 17:30" to "09:00-17:30"; keeps "closed"; anything else becomes empty. */
function centers_clean_hours( $raw ) {
	$raw = strtolower( trim( (string) $raw ) );
	if ( 'closed' === $raw ) {
		return 'closed';
	}
	if ( preg_match( '/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/', $raw, $m ) ) {
		if ( (int) $m[1] > 23 || (int) $m[2] > 59 || (int) $m[3] > 24 || (int) $m[4] > 59 || ( 24 === (int) $m[3] && 0 !== (int) $m[4] ) ) {
			return '';
		}
		return sprintf( '%02d:%s-%02d:%s', $m[1], $m[2], $m[3], $m[4] );
	}
	return '';
}

/* ---------------------------------------------------------------------------
 * Site API: one request returns everything a static build needs.
 * GET /wp-json/centers/v1/site/{center-slug}
 * ------------------------------------------------------------------------- */

add_action( 'rest_api_init', 'centers_register_routes' );
function centers_register_routes() {
	register_rest_route(
		'centers/v1',
		'/site/(?P<slug>[a-z0-9-]+)',
		array(
			'methods'             => 'GET',
			'permission_callback' => '__return_true',
			'callback'            => 'centers_site_response',
		)
	);
}

function centers_meta( $id, $key ) {
	$v = get_post_meta( $id, $key, true );
	return '' === $v ? null : $v;
}

function centers_hours( $id ) {
	$out = array();
	foreach ( array_keys( CENTERS_DAYS ) as $d ) {
		$v = get_post_meta( $id, "hours_$d", true );
		if ( $v ) {
			$out[ $d ] = $v;
		}
	}
	return $out ? $out : null;
}

function centers_image( $attachment_id ) {
	if ( ! $attachment_id ) {
		return null;
	}
	$src = wp_get_attachment_image_src( $attachment_id, 'large' );
	if ( ! $src ) {
		return null;
	}
	return array(
		'url'    => $src[0],
		'width'  => $src[1],
		'height' => $src[2],
		'alt'    => get_post_meta( $attachment_id, '_wp_attachment_image_alt', true ),
	);
}

function centers_site_response( WP_REST_Request $request ) {
	$slug    = $request['slug'];
	$centers = get_posts( array( 'post_type' => 'center', 'name' => $slug, 'numberposts' => 1 ) );
	if ( ! $centers ) {
		return new WP_Error( 'not_found', 'No published center with that slug.', array( 'status' => 404 ) );
	}
	$c = $centers[0];

	$center = array(
		'slug'         => $c->post_name,
		'name'         => $c->post_title,
		'headline'     => centers_meta( $c->ID, 'headline' ),
		'intro'        => centers_meta( $c->ID, 'intro' ),
		'address'      => array(
			'street' => centers_meta( $c->ID, 'street' ),
			'city'   => centers_meta( $c->ID, 'city' ),
			'region' => centers_meta( $c->ID, 'region' ),
			'postal' => centers_meta( $c->ID, 'postal' ),
		),
		'neighborhood' => centers_meta( $c->ID, 'neighborhood' ),
		'phone'        => centers_meta( $c->ID, 'phone' ),
		'geo'          => centers_meta( $c->ID, 'latitude' ) ? array( 'lat' => (float) centers_meta( $c->ID, 'latitude' ), 'lng' => (float) centers_meta( $c->ID, 'longitude' ) ) : null,
		'hours'        => centers_hours( $c->ID ),
		'hoursNote'    => centers_meta( $c->ID, 'hours_note' ),
		'leasingUrl'   => centers_meta( $c->ID, 'leasing_url' ),
		'siteUrl'      => centers_meta( $c->ID, 'site_url' ),
		'heroVideoUrl' => centers_meta( $c->ID, 'hero_video_url' ),
		'heroImage'    => centers_image( get_post_thumbnail_id( $c->ID ) ),
	);

	$tenant_posts = get_posts(
		array(
			'post_type'   => 'tenant',
			'numberposts' => -1,
			'meta_key'    => 'center',
			'meta_value'  => $slug,
			'orderby'     => 'title',
			'order'       => 'ASC',
		)
	);

	$used_categories = array();
	$tenants         = array();
	foreach ( $tenant_posts as $t ) {
		$terms    = get_the_terms( $t->ID, 'tenant_category' );
		$category = $terms && ! is_wp_error( $terms ) ? $terms[0] : null;
		if ( $category ) {
			$used_categories[ $category->slug ] = $category;
		}
		$tenants[] = array(
			// A tenant at two centers can be saved as taco-bell-carmichael; the site still uses /directory/taco-bell/.
			'slug'         => preg_replace( '/-' . preg_quote( $slug, '/' ) . '$/', '', $t->post_name ),
			'name'         => $t->post_title,
			'number'       => centers_meta( $t->ID, 'number' ) ? (int) centers_meta( $t->ID, 'number' ) : null,
			'mapId'        => centers_meta( $t->ID, 'map_id' ),
			'category'     => $category ? $category->slug : null,
			'suite'        => centers_meta( $t->ID, 'suite' ),
			'street'       => centers_meta( $t->ID, 'street' ),
			'phone'        => centers_meta( $t->ID, 'phone' ),
			'website'      => centers_meta( $t->ID, 'website' ),
			'logoUrl'      => centers_meta( $t->ID, 'logo_url' ),
			'locationNote' => centers_meta( $t->ID, 'location_note' ),
			'schemaType'   => centers_meta( $t->ID, 'schema_type' ),
			'featured'     => (bool) centers_meta( $t->ID, 'featured' ),
			'description'  => trim( wp_strip_all_tags( $t->post_content ) ) ? wpautop( $t->post_content ) : null,
			'hours'        => centers_hours( $t->ID ),
			'photo'        => centers_image( get_post_thumbnail_id( $t->ID ) ),
			'modified'     => get_post_modified_time( 'c', true, $t ),
		);
	}

	$categories = array();
	foreach ( get_terms( array( 'taxonomy' => 'tenant_category', 'hide_empty' => false, 'orderby' => 'term_order' ) ) as $term ) {
		if ( isset( $used_categories[ $term->slug ] ) ) {
			$image_id = absint( get_term_meta( $term->term_id, 'centers_card_image_id', true ) );
			$categories[] = array( 'slug' => $term->slug, 'name' => html_entity_decode( $term->name ), 'cardImageUrl' => $image_id ? wp_get_attachment_image_url( $image_id, 'large' ) ?: null : null );
		}
	}

	$pages = array();
	foreach ( get_posts( array( 'post_type' => 'center_page', 'numberposts' => -1, 'meta_key' => 'center', 'meta_value' => $slug, 'orderby' => 'menu_order', 'order' => 'ASC' ) ) as $p ) {
		$pages[] = array(
			// Page slugs are stored as {center}-{page} so all centers can share one install.
			'slug'           => preg_replace( '/^' . preg_quote( $slug, '/' ) . '-/', '', $p->post_name ),
			'title'          => $p->post_title,
			'seoTitle'       => centers_meta( $p->ID, 'seo_title' ),
			'seoDescription' => centers_meta( $p->ID, 'seo_description' ),
			'html'           => apply_filters( 'the_content', $p->post_content ),
		);
	}

	return rest_ensure_response(
		array(
			'center'     => $center,
			'categories' => $categories,
			'tenants'    => $tenants,
			'pages'      => $pages,
		)
	);
}

/* ---------------------------------------------------------------------------
 * Rebuild the static sites after an edit.
 * Set in wp-config.php:
 *   define( 'CENTERS_GITHUB_REPO', 'owner/tsakopoulos-centers' );
 *   define( 'CENTERS_GITHUB_TOKEN', '...' ); // fine-grained token, Contents: read & write on that repo
 * Edits within one minute are batched into a single build.
 * ------------------------------------------------------------------------- */

add_action( 'transition_post_status', 'centers_queue_build', 10, 3 );
function centers_queue_category_build() {
	if ( ! centers_local_multisite() && ! wp_next_scheduled( 'centers_trigger_build' ) ) {
		wp_schedule_single_event( time() + 60, 'centers_trigger_build' );
	}
}
add_action( 'created_tenant_category', 'centers_queue_category_build', 20 );
add_action( 'edited_tenant_category', 'centers_queue_category_build', 20 );
add_action( 'delete_tenant_category', 'centers_queue_category_build', 20 );
function centers_queue_build( $new, $old, $post ) {
	if ( centers_local_multisite() ) {
		return;
	}
	if ( ! in_array( $post->post_type, array( 'center', 'tenant', 'center_page' ), true ) ) {
		return;
	}
	if ( 'publish' !== $new && 'publish' !== $old ) {
		return; // Draft-only edits don't change the public site.
	}
	if ( ! wp_next_scheduled( 'centers_trigger_build' ) ) {
		wp_schedule_single_event( time() + 60, 'centers_trigger_build' );
	}
}

add_action( 'centers_trigger_build', 'centers_trigger_build' );
function centers_trigger_build() {
	if ( centers_local_multisite() ) {
		return false;
	}
	if ( ! defined( 'CENTERS_GITHUB_REPO' ) || ! defined( 'CENTERS_GITHUB_TOKEN' ) ) {
		update_option( 'centers_last_build', array( 'time' => time(), 'ok' => false, 'message' => 'Build settings are missing from wp-config.php.' ) );
		return false;
	}
	$response = wp_remote_post(
		'https://api.github.com/repos/' . CENTERS_GITHUB_REPO . '/dispatches',
		array(
			'timeout' => 15,
			'headers' => array(
				'Authorization' => 'Bearer ' . CENTERS_GITHUB_TOKEN,
				'Accept'        => 'application/vnd.github+json',
				'User-Agent'    => 'centers-content',
			),
			'body'    => wp_json_encode( array( 'event_type' => 'content-updated' ) ),
		)
	);
	$ok = ! is_wp_error( $response ) && 204 === wp_remote_retrieve_response_code( $response );
	update_option(
		'centers_last_build',
		array(
			'time'    => time(),
			'ok'      => $ok,
			'message' => $ok ? 'Site update started.' : ( is_wp_error( $response ) ? $response->get_error_message() : 'GitHub returned ' . wp_remote_retrieve_response_code( $response ) ),
		)
	);
	return $ok;
}

// "Update live sites" button in the admin bar, for changes that don't come from a save.
add_action(
	'admin_bar_menu',
	function ( $bar ) {
		if ( centers_local_multisite() || ! current_user_can( 'edit_others_posts' ) ) {
			return;
		}
		$bar->add_node(
			array(
				'id'    => 'centers-build',
				'title' => 'Update live sites',
				'href'  => wp_nonce_url( admin_url( 'admin-post.php?action=centers_build' ), 'centers_build' ),
			)
		);
	},
	100
);

add_action(
	'admin_post_centers_build',
	function () {
		check_admin_referer( 'centers_build' );
		if ( ! current_user_can( 'edit_others_posts' ) ) {
			wp_die( 'You can’t update the live sites.' );
		}
		centers_trigger_build();
		wp_safe_redirect( wp_get_referer() ? wp_get_referer() : admin_url() );
		exit;
	}
);

add_action(
	'admin_notices',
	function () {
		$last = get_option( 'centers_last_build' );
		if ( ! centers_local_multisite() && $last && ! $last['ok'] && current_user_can( 'edit_others_posts' ) ) {
			printf( '<div class="notice notice-error"><p>The live sites didn’t update: %s</p></div>', esc_html( $last['message'] ) );
		}
	}
);

/* ---------------------------------------------------------------------------
 * Lockdown: this install is an editor, not a public site.
 * ------------------------------------------------------------------------- */

add_filter( 'xmlrpc_enabled', '__return_false' );
add_filter( 'comments_open', '__return_false' );
add_filter( 'pings_open', '__return_false' );
add_action(
	'admin_menu',
	function () {
		remove_menu_page( 'edit-comments.php' );
		remove_menu_page( 'edit.php' ); // Blog posts aren't used.
		remove_menu_page( 'edit.php?post_type=page' ); // Center pages use their own content type.
	}
);

// Offer direct links to each editable center page in the expanded menu.
add_action(
	'admin_menu',
	function () {
		global $submenu;
		$parent = 'edit.php?post_type=center_page';
		if ( ! isset( $submenu[ $parent ] ) ) {
			return;
		}
		$pages = get_posts( array(
			'post_type'   => 'center_page',
			'post_status' => array( 'publish', 'future', 'draft', 'pending', 'private' ),
			'numberposts' => -1,
			'orderby'     => 'menu_order title',
			'order'       => 'ASC',
		) );
		$position = 1;
		foreach ( $pages as $page ) {
			if ( current_user_can( 'edit_post', $page->ID ) ) {
				$title = $page->post_title ? $page->post_title : '(no title)';
				add_submenu_page( $parent, $title, esc_html( $title ), 'edit_posts', 'post.php?post=' . $page->ID . '&action=edit', '', $position++ );
			}
		}
		remove_submenu_page( $parent, $parent );
	},
	20
);

add_filter(
	'submenu_file',
	function ( $submenu_file ) {
		$screen = get_current_screen();
		$post_id = isset( $_GET['post'] ) ? absint( $_GET['post'] ) : 0;
		if ( $screen && 'center_page' === $screen->post_type && $post_id ) {
			return 'post.php?post=' . $post_id . '&action=edit';
		}
		return $submenu_file;
	}
);

add_action(
	'admin_bar_menu',
	function ( $bar ) {
		$bar->remove_node( 'new-page' );
	},
	999
);

// Keep the content editors together, with Media immediately below them.
add_filter( 'custom_menu_order', '__return_true' );
add_filter(
	'menu_order',
	function ( $order ) {
		$pages = array_search( 'edit.php?post_type=center_page', $order, true );
		$tenants = array_search( 'edit.php?post_type=tenant', $order, true );
		if ( false !== $pages && false !== $tenants ) {
			array_splice( $order, $pages, 1 );
			$tenants = array_search( 'edit.php?post_type=tenant', $order, true );
			array_splice( $order, $tenants, 0, 'edit.php?post_type=center_page' );
		}
		$media = array_search( 'upload.php', $order, true );
		$last_content = array_search( 'edit.php?post_type=tenant', $order, true );
		if ( false === $last_content ) {
			$last_content = array_search( 'edit.php?post_type=center_page', $order, true );
		}
		if ( false === $media || false === $last_content ) {
			return $order;
		}
		array_splice( $order, $media, 1 );
		$last_content = array_search( false !== $tenants ? 'edit.php?post_type=tenant' : 'edit.php?post_type=center_page', $order, true );
		array_splice( $order, $last_content + 1, 0, 'upload.php' );
		return $order;
	}
);

// Separate the site's content tools from the standard WordPress settings.
add_action(
	'admin_head',
	function () {
		echo '<style>#adminmenu #menu-media { border-bottom: 1px solid #50575e; padding-bottom: 8px; margin-bottom: 8px; } #adminmenu #menu-media + .wp-menu-separator { display: none; }</style>';
	}
);

// Hide user listings from anonymous API requests.
add_filter(
	'rest_endpoints',
	function ( $endpoints ) {
		if ( ! is_user_logged_in() ) {
			unset( $endpoints['/wp/v2/users'], $endpoints['/wp/v2/users/(?P<id>[\d]+)'] );
		}
		return $endpoints;
	}
);

// Keep this install out of search results.
add_filter( 'wp_robots', fn( $robots ) => array( 'noindex' => true, 'nofollow' => true ) );
add_action( 'send_headers', fn() => header( 'X-Robots-Tag: noindex, nofollow' ) );
add_filter( 'robots_txt', fn() => "User-agent: *\nDisallow: /\n", 99 );
