/* SPDX-License-Identifier: Apache-2.0 */
/* Build-time probe: ask the loaded addon's own exported library definitions. */
#include <node_api.h>
#include <dlfcn.h>
#define ADDON "/app/node_modules/@confluentinc/kafka-javascript/build/Release/confluent-kafka-javascript.node"
static void string(napi_env env,napi_value out,const char* key,const char* value) {
    napi_value result; napi_create_string_utf8(env,value,NAPI_AUTO_LENGTH,&result);
    napi_set_named_property(env,out,key,result);
}
NAPI_MODULE_INIT() {
    void* handle=dlopen(ADDON,RTLD_NOW|RTLD_LOCAL);
    if(!handle){napi_throw_error(env,0,dlerror());return exports;}
    const char* (*zstd)(void)=dlsym(handle,"ZSTD_versionString");
    const char* (*zlib)(void)=dlsym(handle,"zlibVersion");
    const char* (*curl)(void)=dlsym(handle,"lab_native_curl_version");
    const char* (*ssl)(int)=dlsym(handle,"OpenSSL_version");
    const char* (*lz4)(void)=dlsym(handle,"LZ4_versionString");
    const char* (*cjson)(void)=dlsym(handle,"cJSON_Version");
    if(!zstd){napi_throw_error(env,0,"Missing ZSTD_versionString");return exports;}
    if(!zlib){napi_throw_error(env,0,"Missing zlibVersion");return exports;}
    if(!curl){napi_throw_error(env,0,"Missing lab_native_curl_version");return exports;}
    if(!ssl){napi_throw_error(env,0,"Missing OpenSSL_version");return exports;}
    if(!lz4){napi_throw_error(env,0,"Missing LZ4_versionString");return exports;}
    if(!cjson){napi_throw_error(env,0,"Missing cJSON_Version");return exports;}
    string(env,exports,"zstd",zstd()); string(env,exports,"zlib",zlib());
    string(env,exports,"curl",curl()); string(env,exports,"openssl",ssl(0));
    string(env,exports,"lz4",lz4()); string(env,exports,"cjson",cjson());
    dlclose(handle); return exports;
}
