/* SPDX-License-Identifier: Apache-2.0 */
/* Read-only build provenance entry point for libcurl's otherwise hidden symbol. */
extern char* curl_version(void);
__attribute__((visibility("default")))
const char* lab_native_curl_version(void) { return curl_version(); }
