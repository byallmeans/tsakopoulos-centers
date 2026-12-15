<?php
/**
 * Centers Headless theme. Content types and the site API live in the centers-content plugin.
 */

add_action(
	'after_setup_theme',
	function () {
		add_theme_support( 'post-thumbnails' );
		add_theme_support( 'title-tag' );
	}
);

// Simpler admin for client editors.
add_action(
	'wp_dashboard_setup',
	function () {
		remove_meta_box( 'dashboard_primary', 'dashboard', 'side' );
		remove_meta_box( 'dashboard_quick_press', 'dashboard', 'side' );
		remove_meta_box( 'dashboard_activity', 'dashboard', 'normal' );
		wp_add_dashboard_widget(
			'centers_help',
			'Editing the center sites',
			function () {
				echo '<p>Edit <a href="' . esc_url( admin_url( 'edit.php?post_type=tenant' ) ) . '">Tenants</a>, <a href="' . esc_url( admin_url( 'edit.php?post_type=center' ) ) . '">Center Details</a> and <a href="' . esc_url( admin_url( 'edit.php?post_type=center_page' ) ) . '">Center Pages</a>.</p>';
				if ( is_multisite() && 'local' === wp_get_environment_type() ) {
					echo '<p>This is a local environment. Changes do not update a live site; restart the development server or rebuild the preview to see them.</p>';
					return;
				}
				echo '<p>Published changes appear on the live sites about two to three minutes after you save.</p>';
				$last = get_option( 'centers_last_build' );
				if ( $last ) {
					printf( '<p>Last update: %s, %s</p>', esc_html( wp_date( 'M j, g:i a', $last['time'] ) ), esc_html( $last['message'] ) );
				}
			}
		);
	}
);
