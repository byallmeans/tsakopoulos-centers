<?php
/**
 * Front-end requests go to the editor. The public sites are static and hosted separately.
 */
if ( is_user_logged_in() ) {
	wp_safe_redirect( admin_url() );
} else {
	wp_safe_redirect( wp_login_url() );
}
exit;
