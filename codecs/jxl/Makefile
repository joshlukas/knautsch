CODEC_URL = https://github.com/libjxl/libjxl.git
# v0.13.0
CODEC_VERSION = 5a7da83447212fe4900fc29ce97430b881caa67e
CODEC_DIR = node_modules/jxl
CODEC_BUILD_ROOT := $(CODEC_DIR)/build
CODEC_ST_BUILD_DIR := $(CODEC_BUILD_ROOT)/st
CODEC_MT_BUILD_DIR := $(CODEC_BUILD_ROOT)/mt
CODEC_MT_SIMD_BUILD_DIR := $(CODEC_BUILD_ROOT)/mt-simd
ENVIRONMENT = worker

# Only the decoder is used; JPEG XL is read, not written.
OUT_JS = dec/jxl_dec.js
OUT_WASM = $(OUT_JS:.js=.wasm)
OUT_WORKER = $(OUT_JS:.js=.worker.js)

.PHONY: all clean

all: $(OUT_JS)

# Define dependencies for all variations of build artifacts.
$(filter enc/%,$(OUT_JS)): enc/jxl_enc.cpp
$(filter dec/%,$(OUT_JS)): dec/jxl_dec.cpp

# The single-threaded modules get their own libjxl build without thread support.
# Linking them against the threaded build breaks thread-local storage in the
# Embind runtime.
enc/jxl_enc.js dec/jxl_dec.js: CODEC_BUILD_DIR:=$(CODEC_ST_BUILD_DIR)
enc/jxl_enc_mt.js: CODEC_BUILD_DIR:=$(CODEC_MT_BUILD_DIR)
enc/jxl_enc_mt_simd.js: CODEC_BUILD_DIR:=$(CODEC_MT_SIMD_BUILD_DIR)

enc/jxl_enc.js dec/jxl_dec.js: $(CODEC_ST_BUILD_DIR)/lib/libjxl.a
enc/jxl_enc_mt.js: $(CODEC_MT_BUILD_DIR)/lib/libjxl.a $(CODEC_MT_BUILD_DIR)/lib/libjxl_threads.a
enc/jxl_enc_mt_simd.js: $(CODEC_MT_SIMD_BUILD_DIR)/lib/libjxl.a $(CODEC_MT_SIMD_BUILD_DIR)/lib/libjxl_threads.a

# Disable errors on deprecated SIMD intrinsics.
# JPEG-XL & Highway need to catch up, once they do, we can remove this suppression.
export CXXFLAGS += -Wno-deprecated-declarations

# Compile multithreaded wrappers with -pthread.
enc/jxl_enc_mt.js enc/jxl_enc_mt_simd.js: CXXFLAGS+=-pthread

# Only the public API is used.
$(OUT_JS):
	$(CXX) \
		$(CXXFLAGS) \
		$(LDFLAGS) \
		-I $(CODEC_DIR)/lib/include \
		-I $(CODEC_BUILD_DIR)/lib/include \
		--bind \
		-s ENVIRONMENT=$(ENVIRONMENT) \
		-s EXPORT_ES6=1 \
		-o $@ \
		$(filter %.cpp,$+) \
		$(CODEC_BUILD_DIR)/lib/libjxl.a \
		$(CODEC_BUILD_DIR)/lib/libjxl_cms.a \
		$(if $(findstring _mt,$@),$(CODEC_BUILD_DIR)/lib/libjxl_threads.a) \
		$(CODEC_BUILD_DIR)/third_party/highway/libhwy.a \
		$(CODEC_BUILD_DIR)/third_party/brotli/libbrotlienc.a \
		$(CODEC_BUILD_DIR)/third_party/brotli/libbrotlidec.a \
		$(CODEC_BUILD_DIR)/third_party/brotli/libbrotlicommon.a

%/lib/libjxl.a: %/Makefile
	$(MAKE) -C $(<D)

%/lib/libjxl_threads.a: %/lib/libjxl.a
	@true

$(CODEC_ST_BUILD_DIR)/Makefile: CMAKE_FLAGS+=-DJPEGXL_ENABLE_WASM_THREADS=0

# Enable SIMD on a SIMD build.
$(CODEC_MT_SIMD_BUILD_DIR)/Makefile: CXXFLAGS+=-msimd128

%/Makefile: $(CODEC_DIR)/CMakeLists.txt
	emcmake cmake \
	$(CMAKE_FLAGS) \
	-DBUILD_SHARED_LIBS=0 \
	-DJPEGXL_ENABLE_BENCHMARK=0 \
	-DJPEGXL_ENABLE_EXAMPLES=0 \
	-DBUILD_TESTING=0 \
	-DCMAKE_CROSSCOMPILING_EMULATOR=node \
	-DCMAKE_BUILD_TYPE=Release \
	-DJPEGXL_ENABLE_TOOLS=0 \
	-DJPEGXL_ENABLE_DOXYGEN=0 \
	-DJPEGXL_ENABLE_MANPAGES=0 \
	-DJPEGXL_ENABLE_JNI=0 \
	-DJPEGXL_ENABLE_JPEGLI=0 \
	-DJPEGXL_ENABLE_OPENEXR=0 \
	-DJPEGXL_ENABLE_SJPEG=0 \
	-DJPEGXL_ENABLE_PLUGINS=0 \
	-DJPEGXL_ENABLE_VIEWERS=0 \
	-DJPEGXL_ENABLE_DEVTOOLS=0 \
	-DJPEGXL_ENABLE_FUZZERS=0 \
	-DJPEGXL_ENABLE_SKCMS=1 \
	-DJPEGXL_BUNDLE_LIBPNG=0 \
	-B $(@D) \
	$(<D)

$(CODEC_DIR)/CMakeLists.txt:
	$(RM) -r $(@D)
	git init $(@D)
	git -C $(@D) fetch $(CODEC_URL) $(CODEC_VERSION) --depth 1
	git -C $(@D) checkout FETCH_HEAD
	git -C $(@D) submodule update --init --depth 1 --recursive --jobs `nproc`

clean:
	$(RM) $(OUT_JS) $(OUT_WASM) $(OUT_WORKER)
	$(MAKE) -C $(CODEC_BUILD_DIR) clean
	$(MAKE) -C $(CODEC_ST_BUILD_DIR) clean
	$(MAKE) -C $(CODEC_MT_BUILD_DIR) clean
	$(MAKE) -C $(CODEC_MT_SIMD_BUILD_DIR) clean
