リンクの無い画像
================

印が付く画像
------------

.. image:: pic.png
   :alt: 本文

.. figure:: pic.png
   :alt: 図

   キャプション

.. csv-table::
   :file: people.csv

.. list-table::

   * - 人物
     - .. image:: pic.png
          :alt: リスト

印が付かない画像
----------------

.. image:: pic.png
   :alt: リンク
   :target: https://example.com/

.. image:: pic.png
   :alt: 幅
   :width: 10px

.. image:: pic.png
   :alt: 高さ
   :height: 10px

.. image:: pic.png
   :alt: 倍率
   :scale: 50%

.. image:: pic.png
   :alt: 除外
   :class: no-scaled-link
