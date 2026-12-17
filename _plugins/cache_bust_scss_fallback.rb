# frozen_string_literal: true

# Allows `bust_file_cache` to digest Sass-compiled local stylesheets (e.g.
# `/assets/css/site-overrides.css` compiled from `assets/css/site-overrides.scss`)
# by falling back to the `.scss`/`.sass` source file when the `.css` file does
# not exist in the source tree.
module CacheBustScssFallback
  private

  def file_content
    super
  rescue Errno::ENOENT
    asset_index = file_name.index("assets/")
    local_file_name = asset_index ? file_name.slice(asset_index..-1) : file_name
    if local_file_name.end_with?(".css")
      %w[.scss .sass].each do |ext|
        source_path = local_file_name.sub(/\.css\z/, ext)
        return File.read(source_path) if File.file?(source_path)
      end
    end
    raise
  end
end

Jekyll::Hooks.register :site, :after_init do |_site|
  next unless defined?(Jekyll::CacheBust::CacheDigester)

  digester = Jekyll::CacheBust::CacheDigester
  digester.prepend(CacheBustScssFallback) unless digester.ancestors.include?(CacheBustScssFallback)
end
