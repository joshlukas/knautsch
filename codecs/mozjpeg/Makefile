CODEC_URL := https://github.com/mozilla/mozjpeg/archive/refs/tags/v4.1.5.tar.gz
CODEC_DIR := node_modules/mozjpeg
CODEC_BUILD_DIR := $(CODEC_DIR)/build
CODEC_OUT := $(CODEC_BUILD_DIR)/libjpeg.a $(CODEC_BUILD_DIR)/rdswitch.o
ENVIRONMENT = worker

OUT_JS := enc/mozjpeg_enc.js
OUT_WASM := $(OUT_JS:.js=.wasm)

.PHONY: all clean

all: $(OUT_JS)

# Define dependencies for all variations of build artifacts.
$(filter enc/%,$(OUT_JS)): enc/mozjpeg_enc.cpp

%.js: $(CODEC_OUT)
	$(CXX) \
		-I $(CODEC_DIR) \
		-I $(CODEC_BUILD_DIR) \
		${CXXFLAGS} \
		${LDFLAGS} \
		--bind \
		-s ENVIRONMENT=$(ENVIRONMENT) \
		-s EXPORT_ES6=1 \
		-o $@ \
		$+

$(CODEC_BUILD_DIR)/libjpeg.a: $(CODEC_BUILD_DIR)/Makefile
	$(MAKE) -C $(CODEC_BUILD_DIR) jpeg-static

# rdswitch.c belongs to the cjpeg tool, not to the library. The encoder uses its
# helpers for quantisation tables and sampling factors.
$(CODEC_BUILD_DIR)/rdswitch.o: $(CODEC_BUILD_DIR)/Makefile
	$(CC) ${CFLAGS} -I $(CODEC_DIR) -I $(CODEC_BUILD_DIR) -c $(CODEC_DIR)/rdswitch.c -o $@

$(CODEC_BUILD_DIR)/Makefile: $(CODEC_DIR)/CMakeLists.txt
	emcmake cmake \
		-DCMAKE_BUILD_TYPE=Release \
		-DENABLE_SHARED=0 \
		-DENABLE_STATIC=1 \
		-DWITH_SIMD=0 \
		-DWITH_TURBOJPEG=0 \
		-DWITH_ARITH_ENC=0 \
		-DWITH_ARITH_DEC=0 \
		-DPNG_SUPPORTED=0 \
		-DBUILD=knautsch \
		-B $(CODEC_BUILD_DIR) \
		$(CODEC_DIR)
		# ^ Without a fixed BUILD value, MozJPEG puts the build date into the
		# binary, making binaries different each time.

$(CODEC_DIR)/CMakeLists.txt:
	mkdir -p $(CODEC_DIR)
	curl -sL $(CODEC_URL) | tar xz --strip 1 -C $(CODEC_DIR)

clean:
	$(RM) $(OUT_JS) $(OUT_WASM)
	$(MAKE) -C $(CODEC_BUILD_DIR) clean
