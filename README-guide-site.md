# Guide site starter

Copy everything in this folder into the root of the PhyX-Engine repository. Nothing here touches the engine code.

```
mkdocs.yml                 site configuration (Zensical and Material for MkDocs both read it)
requirements.txt           pip install -r requirements.txt
docs/                      lesson pages (.md), flat: docs/lesson-01-falling.md, ...
  widgets/kit/             the widget kit; every widget loads it
  widgets/                 one .html file per interactive widget
  media/                   recorded demo videos (.webm + .mp4) and images
  format-check.md          shows every building block; delete before publishing
guide-code/                the small C++ programs behind every listing and number
.github/workflows/guide.yml  builds and publishes the site on every push to master
```

Add these lines to the repository's `.gitignore`, since they are build output:

```
site/
.cache/
build-guide/
```

Preview while writing:

```
pip install -r requirements.txt
zensical serve            # http://localhost:8000
```

Compile the guide programs:

```
cmake -S guide-code -B build-guide
cmake --build build-guide
```

Publish: on GitHub, open Settings, then Pages, and set Source to "GitHub Actions". Every push to master that changes the guide rebuilds the site.

Tested on 30 Oct 2026: the site builds with Zensical 0.0.73 and with Material for MkDocs 9.8.0 (`mkdocs build --strict`). The format check page, the example widget, maths and video render in light and dark mode and at phone width. guide-code builds with CMake and g++. The GitHub workflow itself has not been run.
