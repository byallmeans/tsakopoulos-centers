<?php
/** Initialize the local network without resetting existing sites or content. */
if ( ! defined( 'WP_CLI' ) || ! WP_CLI || ! is_multisite() ) {
    exit( "Run with WP-CLI in a Multisite network.\n" );
}
require_once ABSPATH . 'wp-admin/includes/plugin.php';
if ( ! is_plugin_active_for_network( 'centers-content/centers-content.php' ) ) {
    $result = activate_plugin( 'centers-content/centers-content.php', '', true );
    if ( is_wp_error( $result ) ) {
        WP_CLI::error( $result->get_error_message() );
    }
}
WP_Theme::network_enable_theme( 'centers-headless' );
$network = get_network();

// Greenhaven is the network's required main site, not an additional subsite.
$configured = get_option( 'centers_center_slug' );
if ( $configured && 'greenhaven' !== $configured ) {
    WP_CLI::error( 'The main site is already assigned to another center; no content was changed.' );
}
if ( ! $configured ) {
    $old_path = trailingslashit( $network->path ) . 'greenhaven/';
    $old_sites = get_sites( array( 'network_id' => $network->id, 'domain' => $network->domain, 'path' => $old_path, 'number' => 1 ) );
    $main_centers = get_posts( array( 'post_type' => 'center', 'post_status' => 'any', 'numberposts' => 1 ) );
    if ( $old_sites || $main_centers ) {
        WP_CLI::error( 'Existing center content needs migration to the main site before setup can continue.' );
    }
    update_option( 'centers_center_slug', 'greenhaven' );
    update_option( 'blogname', 'Greenhaven Plaza' );
    update_option( 'permalink_structure', '/%postname%/' );
    switch_theme( 'centers-headless' );
    $args = array( 'greenhaven' );
    include __DIR__ . '/seed.php';
    WP_CLI::log( 'Initialized Greenhaven Plaza as the main site.' );
} else {
    WP_CLI::log( 'Found Greenhaven Plaza as the main site.' );
}
$centers = array(
    'carmichael' => 'Carmichael Village',
    'sunrise-cirby' => 'Sunrise & Cirby',
);
foreach ( $centers as $slug => $name ) {
    $path = trailingslashit( $network->path ) . $slug . '/';
    $sites = get_sites( array( 'network_id' => $network->id, 'domain' => $network->domain, 'path' => $path, 'number' => 1 ) );
    $created = ! $sites;
    if ( $created ) {
        $id = wpmu_create_blog( $network->domain, $path, $name, get_current_user_id(), array(), $network->id );
        if ( is_wp_error( $id ) ) {
            WP_CLI::error( $id->get_error_message() );
        }
    } else {
        $id = $sites[0]->blog_id;
    }
    switch_to_blog( $id );
    $configured = get_option( 'centers_center_slug' );
    if ( $configured && $configured !== $slug ) {
        restore_current_blog();
        WP_CLI::error( "Center mismatch at $path; existing configuration was not changed." );
    }
    if ( ! $configured ) {
        update_option( 'centers_center_slug', $slug );
    }
    if ( $created ) {
        switch_theme( 'centers-headless' );
        update_option( 'permalink_structure', '/%postname%/' );
    }
    restore_current_blog();
    WP_CLI::log( ( $created ? 'Created ' : 'Found ' ) . $name . ' at ' . $path );
}
WP_CLI::success( 'Local Multisite is ready.' );
