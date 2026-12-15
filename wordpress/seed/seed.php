<?php
/**
 * Loads sample content from seed/*.json into WordPress. Safe to run more than once:
 * existing posts are matched by slug and updated.
 *
 *   wp eval-file wp-content/centers-seed/seed.php            (all centers)
 *   wp eval-file wp-content/centers-seed/seed.php greenhaven (one center)
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Run with: wp eval-file seed.php\n" );
}

$only  = $args[0] ?? null;
$missing_only = in_array( 'missing-only', $args ?? array(), true );
$files = glob( __DIR__ . '/*.json' );

if ( ! function_exists( 'centers_seed_upsert' ) ) {
function centers_seed_upsert( $type, $slug, $title, $content, $meta, $menu_order = 0 ) {
	global $missing_only;
	$existing = get_posts( array( 'post_type' => $type, 'name' => $slug, 'numberposts' => 1, 'post_status' => 'any' ) );
	if ( ! $existing && $missing_only && 'center_page' === $type && ! empty( $meta['center'] ) ) {
		$unprefixed = preg_replace( '/^' . preg_quote( $meta['center'], '/' ) . '-/', '', $slug );
		$existing = get_posts( array( 'post_type' => $type, 'name' => $unprefixed, 'numberposts' => 1, 'post_status' => 'any' ) );
	}
	if ( $existing && $missing_only ) {
		return $existing[0]->ID;
	}
	$postarr  = array(
		'post_type'    => $type,
		'post_name'    => $slug,
		'post_title'   => $title,
		'post_content' => $content ?? '',
		'post_status'  => 'publish',
		'menu_order'   => $menu_order,
	);
	if ( $existing ) {
		$postarr['ID'] = $existing[0]->ID;
	}
	$id = wp_insert_post( wp_slash( $postarr ), true );
	if ( is_wp_error( $id ) ) {
		WP_CLI::warning( "$type $slug: " . $id->get_error_message() );
		return 0;
	}
	foreach ( $meta as $key => $value ) {
		update_post_meta( $id, $key, null === $value ? '' : (string) $value );
	}
	return $id;
}

function centers_seed_hours( $hours ) {
	$meta = array();
	foreach ( array( 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun' ) as $d ) {
		$meta[ "hours_$d" ] = $hours[ $d ] ?? '';
	}
	return $meta;
}
}

foreach ( $files as $file ) {
	$data = json_decode( file_get_contents( $file ), true );
	$c    = $data['center'];
	if ( $only && $only !== $c['slug'] ) {
		continue;
	}

	centers_seed_upsert(
		'center',
		$c['slug'],
		$c['name'],
		'',
		array_merge(
			array(
				'headline'       => $c['headline'] ?? '',
				'intro'          => $c['intro'] ?? '',
				'street'         => $c['address']['street'] ?? '',
				'city'           => $c['address']['city'] ?? '',
				'region'         => $c['address']['region'] ?? '',
				'postal'         => $c['address']['postal'] ?? '',
				'neighborhood'   => $c['neighborhood'] ?? '',
				'phone'          => $c['phone'] ?? '',
				'latitude'       => $c['geo']['lat'] ?? '',
				'longitude'      => $c['geo']['lng'] ?? '',
				'hours_note'     => $c['hoursNote'] ?? '',
				'leasing_url'    => $c['leasingUrl'] ?? '',
				'site_url'       => $c['siteUrl'] ?? '',
				'hero_video_url' => $c['heroVideoUrl'] ?? '',
			),
			centers_seed_hours( $c['hours'] ?? array() )
		)
	);

	foreach ( $data['categories'] as $i => $cat ) {
		if ( ! term_exists( $cat['slug'], 'tenant_category' ) ) {
			wp_insert_term( $cat['name'], 'tenant_category', array( 'slug' => $cat['slug'] ) );
		}
	}

	foreach ( $data['tenants'] as $t ) {
		$id = centers_seed_upsert(
			'tenant',
			$t['slug'],
			$t['name'],
			$t['description'] ?? '',
			array_merge(
				array(
					'center'        => $c['slug'],
					'number'        => $t['number'] ?? '',
					'map_id'        => $t['mapId'] ?? '',
					'suite'         => $t['suite'] ?? '',
					'street'        => $t['street'] ?? '',
					'phone'         => $t['phone'] ?? '',
					'website'       => $t['website'] ?? '',
					'logo_url'      => $t['logoUrl'] ?? '',
					'location_note' => $t['locationNote'] ?? '',
					'schema_type'   => $t['schemaType'] ?? '',
					'featured'      => ! empty( $t['featured'] ) ? '1' : '',
				),
				centers_seed_hours( $t['hours'] ?? array() )
			)
		);
		if ( $id && ! empty( $t['category'] ) ) {
			wp_set_object_terms( $id, $t['category'], 'tenant_category' );
		}
	}

	foreach ( $data['pages'] as $i => $p ) {
		centers_seed_upsert(
			'center_page',
			$c['slug'] . '-' . $p['slug'],
			$p['title'],
			$p['html'] ?? '',
			array(
				'center'          => $c['slug'],
				'seo_title'       => $p['seoTitle'] ?? '',
				'seo_description' => $p['seoDescription'] ?? '',
			),
			$i
		);
	}

	WP_CLI::success( sprintf( '%s: %d tenants, %d pages', $c['name'], count( $data['tenants'] ), count( $data['pages'] ) ) );
}
